"""O admin reenvia o link e exclui o cadastro de quem ainda não verificou o e-mail (RF-206, RF-207)."""

import re
import uuid
from collections.abc import Callable, Iterator
from datetime import datetime, timedelta
from typing import Any
from unittest import mock

import pytest
from django.core import mail
from django.utils import timezone
from rest_framework.test import APIClient

from acesso import tasks
from acesso.models import Convite, Situacao, Usuario
from acesso.services import cadastro, correcao, usuarios
from acesso.services.tokens import gerar_token_de_verificacao
from acesso.tests.conftest import SENHA, criar_diretor
from auditoria import public as auditoria
from kernel.errors import BusinessError
from tests import apoio
from tests.concorrencia import SUCESSO, cruzar

BASE = "/api/v1/acesso/"
USUARIOS = f"{BASE}usuarios/"
CONVITES = f"{BASE}convites/"
CADASTROS = f"{BASE}cadastros/"
VERIFICACOES = f"{BASE}verificacoes/"


@pytest.fixture(autouse=True)
def _executar_na_hora_o_que_roda_depois_do_commit(request: pytest.FixtureRequest) -> Iterator[None]:
    if request.node.get_closest_marker("sem_atalho_de_commit"):
        yield
        return
    with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
        yield


def _convidar(client_admin: APIClient) -> str:
    return str(client_admin.post(CONVITES).json()["link"]).rsplit("/", 1)[1]


def _cadastrar(token: str) -> Any:
    return APIClient().post(
        CADASTROS,
        {
            "token": token,
            "nome": "Caio Convidado",
            "nome_de_usuario": "caio",
            "telefone": "",
            "email": "caio@exemplo.com",
            "senha": SENHA,
        },
    )


@pytest.fixture
def caio(client_admin: APIClient) -> Usuario:
    assert _cadastrar(_convidar(client_admin)).status_code == 201
    mail.outbox.clear()
    return Usuario.objects.get(nome_de_usuario="caio")


def _reenviar(client: APIClient, usuario_id: uuid.UUID) -> Any:
    return client.post(f"{USUARIOS}{usuario_id}/reenviar-verificacao/")


def _excluir(client: APIClient, usuario_id: uuid.UUID) -> Any:
    return client.post(f"{USUARIOS}{usuario_id}/excluir-cadastro/")


def _depois(**tempo: int) -> Any:
    return mock.patch("django.utils.timezone.now", return_value=timezone.now() + timedelta(**tempo))


def _codigo(resposta: Any) -> tuple[int, str]:
    return resposta.status_code, resposta.json()["error"]["code"]


def _token_enviado() -> str:
    achado = re.search(r"https://clube\.exemplo/verificar/(\S+)", str(mail.outbox[-1].body))
    assert achado
    return achado.group(1)


def _na_lista(client_admin: APIClient, usuario_id: uuid.UUID) -> dict[str, Any]:
    return next(dict(u) for u in client_admin.get(USUARIOS).json() if u["id"] == str(usuario_id))


# Reenviar ------------------------------------------------------------------------------------------------


@pytest.mark.django_db
def test_o_admin_reenvia_um_link_que_vale(client_admin: APIClient, admin: Usuario, caio: Usuario) -> None:
    resposta = _reenviar(client_admin, caio.id)

    assert (resposta.status_code, resposta.content) == (202, b"")
    assert [m.to for m in mail.outbox] == [["caio@exemplo.com"]]
    [registro] = auditoria.historico_do_item("usuario", caio.id)
    assert (registro.acao, registro.ator_id) == ("VERIFICACAO_REENVIADA", admin.id)
    assert "caio" not in str(registro.dados).lower()
    assert APIClient().post(VERIFICACOES, {"token": _token_enviado()}).status_code == 204


@pytest.mark.django_db
def test_o_reenvio_nao_estende_o_prazo_e_o_email_diz_ate_quando_vale(
    client_admin: APIClient, caio: Usuario
) -> None:
    fim = timezone.localtime(caio.criado_em + timedelta(hours=24))

    with _depois(hours=20):
        assert _reenviar(client_admin, caio.id).status_code == 202

    corpo = str(mail.outbox[-1].body)
    assert f"Ele vale até {fim:%d/%m/%Y}, às {fim:%H:%M}." in corpo
    assert "24 horas" not in corpo
    with _depois(hours=25):
        assert APIClient().post(VERIFICACOES, {"token": _token_enviado()}).status_code == 400


@pytest.mark.django_db
def test_o_reenvio_do_admin_e_o_da_pessoa_somam_no_mesmo_limite(
    client_admin: APIClient, caio: Usuario
) -> None:
    for _ in range(2):
        cadastro.reenviar_verificacao(identificador="caio")
    assert _reenviar(client_admin, caio.id).status_code == 202

    assert _codigo(_reenviar(client_admin, caio.id)) == (429, "MUITAS_TENTATIVAS")

    assert len(mail.outbox) == 3
    assert len(auditoria.historico_do_item("usuario", caio.id)) == 1


@pytest.mark.django_db
def test_ha_um_limite_por_quem_pede(client_admin: APIClient, admin: Usuario) -> None:
    pendentes = [criar_diretor(f"pendente{n}", Situacao.AGUARDANDO_VERIFICACAO) for n in range(21)]

    situacoes = [_reenviar(client_admin, p.id).status_code for p in pendentes]

    assert situacoes == [202] * 20 + [429]


@pytest.mark.django_db
def test_o_cadastro_vencido_nao_recebe_outro_link(client_admin: APIClient, caio: Usuario) -> None:
    with _depois(hours=25):
        assert _codigo(_reenviar(client_admin, caio.id)) == (422, "PRAZO_DE_VERIFICACAO_VENCIDO")
    assert mail.outbox == []


@pytest.mark.django_db
@pytest.mark.sem_atalho_de_commit
def test_so_o_id_vai_para_a_fila_e_so_depois_do_commit(
    admin: Usuario, django_capture_on_commit_callbacks: Callable[..., Any]
) -> None:
    pendente = criar_diretor("pendente", Situacao.AGUARDANDO_VERIFICACAO)
    with mock.patch.object(tasks.enviar_email_de_verificacao, "delay") as enfileirar:
        with django_capture_on_commit_callbacks(execute=True):
            cadastro.reenviar_pelo_admin(ator=admin, usuario_id=pendente.id)
            enfileirar.assert_not_called()
        enfileirar.assert_called_once_with(str(pendente.id))


# Excluir -------------------------------------------------------------------------------------------------


@pytest.mark.django_db
def test_excluir_libera_o_nome_de_usuario_e_o_email_e_o_convite_continua_usado(
    client_admin: APIClient, admin: Usuario, caio: Usuario
) -> None:
    convite = Convite.objects.get(usado_por=caio)

    resposta = _excluir(client_admin, caio.id)

    assert (resposta.status_code, resposta.content) == (204, b"")
    assert not Usuario.objects.filter(pk=caio.id).exists()
    convite.refresh_from_db()
    assert convite.usado_em is not None
    # O histórico do usuário deixa de abrir; quem excluiu fica também no do convite.
    for item in (("usuario", caio.id), ("convite", convite.id)):
        ultimo = auditoria.historico_do_item(*item)[-1]
        assert (ultimo.acao, ultimo.ator_id) == ("CADASTRO_DESCARTADO", admin.id)
        assert "caio" not in f"{ultimo.dados}{ultimo.justificativa}".lower()
    historico = client_admin.get(f"{CONVITES}{convite.id}/historico/").json()
    assert historico[0]["acao"] == "CADASTRO_DESCARTADO"
    assert _cadastrar(_convidar(client_admin)).status_code == 201


@pytest.mark.django_db
def test_o_link_do_cadastro_excluido_nao_funciona(client_admin: APIClient, caio: Usuario) -> None:
    _reenviar(client_admin, caio.id)
    token = _token_enviado()

    _excluir(client_admin, caio.id)

    assert _codigo(APIClient().post(VERIFICACOES, {"token": token})) == (400, "LINK_INVALIDO")
    assert _codigo(_excluir(client_admin, caio.id)) == (404, "NOT_FOUND")


@pytest.mark.django_db
def test_o_cadastro_vencido_que_ainda_esta_na_lista_pode_ser_excluido(
    client_admin: APIClient, caio: Usuario
) -> None:
    with _depois(hours=25):
        assert _excluir(client_admin, caio.id).status_code == 204
    assert not Usuario.objects.filter(pk=caio.id).exists()


@pytest.mark.django_db
def test_o_cadastro_sem_convite_tambem_e_excluido(client_admin: APIClient) -> None:
    pendente = criar_diretor("pendente", Situacao.AGUARDANDO_VERIFICACAO)

    assert _excluir(client_admin, pendente.id).status_code == 204


# As duas -------------------------------------------------------------------------------------------------

ACOES = pytest.mark.parametrize("acao", [_reenviar, _excluir])


@ACOES
@pytest.mark.django_db
@pytest.mark.parametrize("situacao", [Situacao.ATIVO, Situacao.INATIVO])
def test_quem_ja_verificou_o_email_e_recusado(
    client_admin: APIClient, acao: Callable[..., Any], situacao: Situacao
) -> None:
    alvo = criar_diretor("alvo", situacao)

    assert _codigo(acao(client_admin, alvo.id)) == (422, "USUARIO_NAO_AGUARDA_VERIFICACAO")

    assert Usuario.objects.get(pk=alvo.id).situacao == situacao
    assert auditoria.historico_do_item("usuario", alvo.id) == []


@ACOES
@pytest.mark.django_db
def test_a_conta_anonimizada_e_recusada(client_admin: APIClient, acao: Callable[..., Any]) -> None:
    alvo = criar_diretor("alvo", Situacao.INATIVO)
    Usuario.objects.filter(pk=alvo.pk).update(telefone="", anonimizado_em=timezone.now())

    assert _codigo(acao(client_admin, alvo.id)) == (409, "CONTA_ANONIMIZADA")
    assert Usuario.objects.filter(pk=alvo.pk).exists()


@ACOES
@pytest.mark.django_db
def test_so_o_admin_pode_e_o_inexistente_nao_e_achado(
    client_admin: APIClient, client_diretor: APIClient, acao: Callable[..., Any]
) -> None:
    pendente = criar_diretor("pendente", Situacao.AGUARDANDO_VERIFICACAO)

    assert _codigo(acao(APIClient(), pendente.id)) == (401, "NOT_AUTHENTICATED")
    assert _codigo(acao(client_diretor, pendente.id)) == (403, "PERMISSION_DENIED")
    assert _codigo(acao(client_admin, uuid.uuid4())) == (404, "NOT_FOUND")
    assert Usuario.objects.filter(pk=pendente.id).exists()


@pytest.mark.django_db
def test_o_servico_confere_o_admin_de_novo(diretor: Usuario) -> None:
    pendente = criar_diretor("pendente", Situacao.AGUARDANDO_VERIFICACAO)
    for servico in (cadastro.reenviar_pelo_admin, cadastro.excluir_pendente):
        with pytest.raises(BusinessError) as erro:
            servico(ator=diretor, usuario_id=pendente.id)
        assert erro.value.code == "PERMISSION_DENIED"


@pytest.mark.django_db
def test_a_lista_diz_o_que_se_pode_fazer_e_ate_quando_o_cadastro_vale(
    client_admin: APIClient, caio: Usuario, admin: Usuario
) -> None:
    item = _na_lista(client_admin, caio.id)
    assert item["acoes"] == ["reenviar_verificacao", "excluir_cadastro"]
    fim = datetime.fromisoformat(item["verificar_ate"])
    assert fim == caio.criado_em + timedelta(hours=24)
    assert _na_lista(client_admin, admin.id)["verificar_ate"] is None

    with _depois(hours=25):
        assert _na_lista(client_admin, caio.id)["acoes"] == ["excluir_cadastro"]


# Ao mesmo tempo, com transações reais --------------------------------------------------------------------


@pytest.fixture
def pendente(transactional_db: None) -> Usuario:
    return criar_diretor("pendente", Situacao.AGUARDANDO_VERIFICACAO)


@pytest.fixture
def ana(transactional_db: None) -> Usuario:
    return apoio.criar_admin()


def _verificar(usuario: Usuario) -> Callable[[], Any]:
    token = gerar_token_de_verificacao(usuario)
    return lambda: cadastro.verificar(token=token)


@pytest.mark.django_db(transaction=True)
@pytest.mark.sem_atalho_de_commit
def test_a_verificacao_que_chega_antes_impede_a_exclusao(ana: Usuario, pendente: Usuario) -> None:
    def excluir() -> None:
        cadastro.excluir_pendente(ator=ana, usuario_id=pendente.id)

    assert cruzar(_verificar(pendente), excluir) == "USUARIO_NAO_AGUARDA_VERIFICACAO"
    assert Usuario.objects.get(pk=pendente.id).situacao == Situacao.ATIVO


@pytest.mark.django_db(transaction=True)
@pytest.mark.sem_atalho_de_commit
def test_a_exclusao_que_chega_antes_impede_a_verificacao(ana: Usuario, pendente: Usuario) -> None:
    def excluir() -> None:
        cadastro.excluir_pendente(ator=ana, usuario_id=pendente.id)

    assert cruzar(excluir, _verificar(pendente)) == "LINK_INVALIDO"
    assert not Usuario.objects.filter(pk=pendente.id).exists()


@pytest.mark.django_db(transaction=True)
@pytest.mark.sem_atalho_de_commit
def test_excluir_duas_vezes_ou_com_o_descarte_vale_uma(ana: Usuario, pendente: Usuario) -> None:
    def excluir() -> None:
        cadastro.excluir_pendente(ator=ana, usuario_id=pendente.id)

    assert cruzar(excluir, excluir) == "NOT_FOUND"

    outro = criar_diretor("outro", Situacao.AGUARDANDO_VERIFICACAO)
    Usuario.objects.filter(pk=outro.pk).update(criado_em=timezone.now() - timedelta(hours=25))
    assert (
        cruzar(
            lambda: cadastro.excluir_pendente(ator=ana, usuario_id=outro.id),
            cadastro.descartar_cadastros_vencidos,
        )
        == SUCESSO
    )
    registros = auditoria.historico_do_item("usuario", outro.id)
    assert [(r.acao, r.ator_id) for r in registros] == [("CADASTRO_DESCARTADO", ana.id)]


@pytest.mark.django_db(transaction=True)
@pytest.mark.sem_atalho_de_commit
def test_um_cadastro_pendente_nao_tem_o_nome_corrigido_nem_e_desativado(
    ana: Usuario, pendente: Usuario
) -> None:
    """As ações novas não abrem as outras: quem aguarda verificação segue fora delas."""
    for servico in (usuarios.desativar, lambda **k: correcao.corrigir_nome(nome="Outro", **k)):
        with pytest.raises(BusinessError):
            servico(ator=ana, usuario_id=pendente.id)
