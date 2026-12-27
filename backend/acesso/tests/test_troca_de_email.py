"""Trocar o e-mail de uma conta: o admin pede, e só o link com a senha conclui (RF-182, RF-183, RN-041).

O que mais importa aqui é o que não acontece: outro administrador não toma a conta, e nenhum endereço, senha
ou token aparece em auditoria, log ou fila (RNF-26).
"""

import logging
import re
import time
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from smtplib import SMTPRecipientsRefused
from typing import Any
from unittest import mock

import pytest
from django.contrib.sessions.models import Session
from django.core import mail
from django.test import override_settings
from django.utils import timezone
from kombu.exceptions import OperationalError
from rest_framework.test import APIClient

from acesso import tasks
from acesso.models import (
    ModoDeEntrada,
    MotivoDoEncerramento,
    Plataforma,
    SessaoDoAplicativo,
    Situacao,
    SituacaoDaTroca,
    TrocaDeEmail,
    Usuario,
)
from acesso.services import correcao, emails, sessao_do_aplicativo, tokens
from acesso.services.senha import gerar_token_de_recuperacao
from acesso.tests.conftest import SENHA, criar_diretor, entrar
from acesso.tests.fakes import VerificadorGoogleFalso
from auditoria import public as auditoria
from kernel.errors import BusinessError

pytestmark = pytest.mark.django_db

ACESSO = "/api/v1/acesso/"
USUARIOS = f"{ACESSO}usuarios/"
CONSULTAR = f"{ACESSO}trocas-de-email/consultar/"
CONFIRMAR = f"{ACESSO}trocas-de-email/confirmar/"
SESSAO = f"{ACESSO}sessao/"
ANTIGO = "bia@exemplo.com"
NOVO = "beatriz@novo.exemplo"
ERRADA = "errada-de-proposito"


@pytest.fixture(autouse=True)
def _executar_na_hora_o_que_roda_depois_do_commit() -> Iterator[None]:
    with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
        yield


@pytest.fixture(autouse=True)
def _google_falso() -> Iterator[None]:
    VerificadorGoogleFalso.identidades.clear()
    with override_settings(GOOGLE_VERIFIER="acesso.tests.fakes.VerificadorGoogleFalso"):
        yield
    VerificadorGoogleFalso.identidades.clear()


def _pedir(client: APIClient, usuario: Usuario, email: str = NOVO, **extra: Any) -> Any:
    return client.post(f"{USUARIOS}{usuario.id}/trocar-email/", {"email": email, **extra})


def _token(mensagem: Any) -> str:
    achado = re.search(r"https://clube\.exemplo/confirmar-email/(\S+)", mensagem.body)
    assert achado, mensagem.body
    return achado.group(1)


def _link(client: APIClient, usuario: Usuario, email: str = NOVO) -> str:
    """Pede a troca e devolve o token que chegou ao endereço novo."""
    mail.outbox.clear()
    assert _pedir(client, usuario, email).status_code == 202
    return _token(next(m for m in mail.outbox if m.to == [email]))


def _confirmar(token: str, senha: str | None = SENHA, client: APIClient | None = None) -> Any:
    corpo = {"token": token} if senha is None else {"token": token, "senha": senha}
    return (client or APIClient()).post(CONFIRMAR, corpo)


def _nada_mudou(usuario: Usuario) -> bool:
    return Usuario.objects.get(pk=usuario.pk).email == ANTIGO


def _abrir_no_app(usuario: Usuario) -> SessaoDoAplicativo:
    sessao, _ = sessao_do_aplicativo.abrir(
        usuario=usuario,
        instalacao_id=uuid.uuid4(),
        plataforma=Plataforma.ANDROID,
        modelo="Pixel 8",
        modo=ModoDeEntrada.SENHA,
    )
    return sessao


# Pedir.


def test_pedir_nao_muda_nada_e_avisa_os_dois_enderecos(
    client_admin: APIClient, admin: Usuario, diretor: Usuario
) -> None:
    mail.outbox.clear()

    resposta = _pedir(client_admin, diretor, " Beatriz@Novo.Exemplo ")

    assert (resposta.status_code, resposta.content) == (202, b"")
    assert _nada_mudou(diretor)
    por_destino = {m.to[0]: m for m in mail.outbox}
    assert set(por_destino) == {NOVO, ANTIGO}
    assert _token(por_destino[NOVO])
    # Quem lê o endereço antigo fica sabendo do pedido, mas não do endereço novo nem do link.
    assert NOVO not in por_destino[ANTIGO].body
    assert "confirmar-email" not in por_destino[ANTIGO].body
    troca = TrocaDeEmail.objects.get()
    assert (troca.situacao, troca.pedida_por, troca.email_novo) == ("PENDENTE", admin, NOVO)
    (registro,) = auditoria.historico_do_item("usuario", diretor.id)
    assert (registro.acao, registro.ator_id) == ("TROCA_DE_EMAIL_PEDIDA", admin.id)
    assert registro.dados == {"troca_id": str(troca.id)}


def test_o_admin_pede_a_troca_do_proprio_email(client_admin: APIClient, admin: Usuario) -> None:
    assert _confirmar(_link(client_admin, admin)).status_code == 204
    assert Usuario.objects.get(pk=admin.pk).email == NOVO


@pytest.mark.parametrize("email", [ANTIGO, "BIA@exemplo.com", "ana@exemplo.com"])
def test_o_email_atual_e_o_de_outra_conta_sao_recusados(
    client_admin: APIClient, diretor: Usuario, email: str
) -> None:
    resposta = _pedir(client_admin, diretor, email)

    assert (resposta.status_code, resposta.json()["error"]["code"]) == (409, "EMAIL_EM_USO")
    assert not TrocaDeEmail.objects.exists()


@pytest.mark.parametrize("email", ["", "sem-arroba", "a@b", f"{'x' * 250}@exemplo.com"])
def test_email_invalido_e_recusado(client_admin: APIClient, diretor: Usuario, email: str) -> None:
    resposta = _pedir(client_admin, diretor, email)

    assert resposta.status_code == 400
    assert "email" in resposta.json()["error"]["details"]


@pytest.mark.parametrize("situacao", [Situacao.INATIVO, Situacao.AGUARDANDO_VERIFICACAO])
def test_so_conta_ativa_troca_de_email(client_admin: APIClient, situacao: Situacao) -> None:
    resposta = _pedir(client_admin, criar_diretor("edu", situacao))

    assert (resposta.status_code, resposta.json()["error"]["code"]) == (422, "USUARIO_NAO_ESTA_ATIVO")


def test_a_conta_anonimizada_nao_troca_de_email(client_admin: APIClient, diretor: Usuario) -> None:
    Usuario.objects.filter(pk=diretor.pk).update(
        situacao=Situacao.INATIVO, telefone="", anonimizado_em=datetime(2026, 3, 10, tzinfo=UTC)
    )

    resposta = _pedir(client_admin, diretor)

    assert (resposta.status_code, resposta.json()["error"]["code"]) == (409, "CONTA_ANONIMIZADA")


def test_so_o_admin_pede(client_diretor: APIClient, admin: Usuario, diretor: Usuario) -> None:
    assert _pedir(client_diretor, diretor).status_code == 403
    assert _pedir(client_diretor, admin).status_code == 403
    assert _pedir(APIClient(), diretor).status_code == 401
    with pytest.raises(BusinessError, match="Só o admin"):
        correcao.pedir_troca_de_email(ator=diretor, usuario_id=diretor.id, email=NOVO)
    assert not TrocaDeEmail.objects.exists()


def test_o_quarto_pedido_na_hora_e_recusado_e_o_terceiro_continua_valendo(
    client_admin: APIClient, admin: Usuario, diretor: Usuario
) -> None:
    for n in (1, 2):
        _link(client_admin, diretor, f"n{n}@novo.exemplo")
    token = _link(client_admin, diretor)

    quarto = _pedir(client_admin, diretor, "n4@novo.exemplo")

    assert (quarto.status_code, quarto.json()["error"]["code"]) == (429, "MUITAS_TENTATIVAS")
    # O limite é de cada conta.
    assert _pedir(client_admin, admin, "ana@novo.exemplo").status_code == 202
    assert _confirmar(token).status_code == 204


def test_um_pedido_novo_cancela_o_anterior(client_admin: APIClient, diretor: Usuario) -> None:
    antigo = _link(client_admin, diretor, "primeiro@novo.exemplo")
    novo = _link(client_admin, diretor)

    assert _confirmar(antigo).json()["error"]["code"] == "LINK_INVALIDO"
    assert _confirmar(novo).status_code == 204
    assert sorted(TrocaDeEmail.objects.values_list("situacao", flat=True)) == ["CANCELADA", "CONFIRMADA"]
    assert set(TrocaDeEmail.objects.values_list("email_novo", flat=True)) == {""}


def test_as_rotas_nao_aceitam_outro_campo(client_admin: APIClient, diretor: Usuario) -> None:
    token = _link(client_admin, diretor)

    respostas = [
        _pedir(client_admin, diretor, senha=SENHA),
        APIClient().post(CONSULTAR, {"token": token, "usuario_id": str(diretor.id)}),
        APIClient().post(CONFIRMAR, {"token": token, "senha": SENHA, "email": "x@exemplo.com"}),
    ]

    assert [r.status_code for r in respostas] == [400, 400, 400]
    assert _nada_mudou(diretor)


@pytest.mark.parametrize("situacao", list(Situacao))
def test_a_acao_aparece_so_onde_a_rota_aceita(client_admin: APIClient, situacao: Situacao) -> None:
    alvo = criar_diretor("edu", situacao)
    oferecida = next(u for u in client_admin.get(USUARIOS).json() if u["id"] == str(alvo.id))["acoes"]

    assert ("trocar_email" in oferecida) is (_pedir(client_admin, alvo).status_code == 202)


# Consultar.


def test_quem_tem_o_link_ve_o_endereco_antes_de_digitar_a_senha(
    client_admin: APIClient, diretor: Usuario
) -> None:
    resposta = APIClient().post(CONSULTAR, {"token": _link(client_admin, diretor)})

    assert resposta.status_code == 200
    # Só isto: nem o nome, nem o endereço atual, nem o ID da conta.
    assert resposta.json() == {"exige_senha": True, "email_novo": NOVO}
    assert _nada_mudou(diretor)


# Confirmar.


def test_o_link_com_a_senha_troca_o_email_e_derruba_todo_acesso_anterior(
    client_admin: APIClient, diretor: Usuario
) -> None:
    Usuario.objects.filter(pk=diretor.pk).update(google_sub="google-antigo")
    diretor.refresh_from_db()
    navegador, outro = APIClient(), APIClient()
    entrar(navegador, "bia")
    entrar(outro, "bia")
    aparelho = _abrir_no_app(diretor)
    recuperacao = gerar_token_de_recuperacao(diretor)
    token = _link(client_admin, diretor)
    mail.outbox.clear()
    antes = timezone.now()

    resposta = _confirmar(token)

    assert (resposta.status_code, resposta.content) == (204, b"")
    diretor.refresh_from_db()
    assert (diretor.email, diretor.google_sub) == (NOVO, None)
    assert diretor.email_verificado_em is not None
    assert diretor.email_verificado_em >= antes
    assert [c.get(SESSAO).json()["usuario"] for c in (navegador, outro)] == [None, None]
    assert client_admin.get(SESSAO).json()["usuario"] is not None
    aparelho.refresh_from_db()
    assert aparelho.motivo_do_encerramento == MotivoDoEncerramento.EMAIL_ALTERADO
    antigo = APIClient().post(f"{ACESSO}senhas/redefinir/", {"token": recuperacao, "senha": "x-frase-longa"})
    assert antigo.json()["error"]["code"] == "LINK_INVALIDO"
    assert [m.to for m in mail.outbox] == [[ANTIGO]]
    assert NOVO not in mail.outbox[0].body
    troca = TrocaDeEmail.objects.get()
    assert (troca.situacao, troca.email_novo, troca.email_anterior) == ("CONFIRMADA", "", "")
    registro = next(
        r for r in auditoria.historico_do_item("usuario", diretor.id) if r.acao == "EMAIL_ALTERADO"
    )
    assert (registro.ator_id, registro.dados) == (diretor.id, {"troca_id": str(troca.id)})
    entrar(APIClient(), NOVO)
    assert APIClient().post(SESSAO, {"identificador": ANTIGO, "senha": SENHA}).status_code == 401


def test_depois_da_troca_o_google_antigo_nao_entra_e_o_novo_se_vincula(
    client_admin: APIClient, diretor: Usuario
) -> None:
    VerificadorGoogleFalso.aceitar("cred-antiga", email=ANTIGO, sub="google-antigo")
    VerificadorGoogleFalso.aceitar("cred-nova", email=NOVO, sub="google-novo")
    assert APIClient().post(f"{SESSAO}google/", {"credencial": "cred-antiga"}).status_code == 200
    _confirmar(_link(client_admin, diretor))

    antiga = APIClient().post(f"{SESSAO}google/", {"credencial": "cred-antiga"})
    nova = APIClient().post(f"{SESSAO}google/", {"credencial": "cred-nova"})

    assert (antiga.status_code, nova.status_code) == (403, 200)
    assert Usuario.objects.get(pk=diretor.pk).google_sub == "google-novo"


def test_sem_a_senha_certa_nada_muda_e_o_link_continua_valendo(
    client_admin: APIClient, diretor: Usuario
) -> None:
    token = _link(client_admin, diretor)

    recusas = [_confirmar(token, ERRADA), _confirmar(token, None), _confirmar(token, "")]

    for recusa in recusas:
        # Nunca 401: o site trataria como sessão perdida.
        assert (recusa.status_code, recusa.json()["error"]["code"]) == (400, "VALIDATION_ERROR")
        assert set(recusa.json()["error"]["details"]) == {"senha"}
    assert _nada_mudou(diretor)
    assert _confirmar(token).status_code == 204


def test_outro_admin_com_o_link_na_mao_nao_toma_a_conta_nem_tirando_o_papel(
    client_admin: APIClient, admin: Usuario, diretor: Usuario
) -> None:
    """O ataque inteiro: tirar o papel, pôr o próprio endereço, abrir o link e tentar com a própria senha."""
    admin.set_password("a-frase-do-atacante")
    admin.save(update_fields=["password"])
    atacante = APIClient()
    entrar(atacante, "ana.admin", "a-frase-do-atacante")
    diretor.tornar_admin()
    diretor.save(update_fields=["admin"])

    com_papel = _link(atacante, diretor, "ana+bia@exemplo.com")
    assert _confirmar(com_papel, "a-frase-do-atacante", atacante).status_code == 400
    assert atacante.post(f"{USUARIOS}{diretor.id}/remover-admin/").status_code == 200
    sem_papel = _link(atacante, diretor, "ana+bia@exemplo.com")
    assert _confirmar(sem_papel, "a-frase-do-atacante", atacante).status_code == 400
    # Pedir uma senha nova também não ajuda: ela vai para o endereço que ainda vale.
    mail.outbox.clear()
    for email in ("ana+bia@exemplo.com", ANTIGO):
        APIClient().post(f"{ACESSO}senhas/recuperar/", {"email": email})

    assert [m.to for m in mail.outbox] == [[ANTIGO]]
    assert _nada_mudou(diretor)


def test_a_sexta_senha_errada_e_barrada_e_a_conta_e_a_mesma_do_login(
    client_admin: APIClient, diretor: Usuario
) -> None:
    token = _link(client_admin, diretor)
    for _vez in range(3):
        assert _confirmar(token, ERRADA).status_code == 400
    for _vez in range(2):
        assert APIClient().post(SESSAO, {"identificador": "bia", "senha": ERRADA}).status_code == 401

    # Nem a senha certa passa, e pedir outra troca não zera a conta.
    assert _confirmar(token).json()["error"]["code"] == "MUITAS_TENTATIVAS"
    assert _confirmar(_link(client_admin, diretor)).status_code == 429
    assert _nada_mudou(diretor)


def test_quem_nao_tem_senha_cria_uma_pelo_endereco_antigo_e_conclui(
    client_admin: APIClient, diretor: Usuario
) -> None:
    diretor.set_unusable_password()
    diretor.save(update_fields=["password"])
    token = _link(client_admin, diretor)
    assert _confirmar(token).status_code == 400
    mail.outbox.clear()
    APIClient().post(f"{ACESSO}senhas/recuperar/", {"email": ANTIGO})
    recuperacao = mail.outbox[0].body.split("/redefinir-senha/")[1].split()[0]
    APIClient().post(f"{ACESSO}senhas/redefinir/", {"token": recuperacao, "senha": "frase-nova-comprida"})

    assert _confirmar(token, "frase-nova-comprida").status_code == 204


def test_toda_recusa_do_link_e_igual(client_admin: APIClient, admin: Usuario) -> None:
    contas = {n: criar_diretor(n) for n in ("vencido", "assinatura", "usado", "cancelado", "inativo")}
    links = {n: _link(client_admin, conta, f"{n}@novo.exemplo") for n, conta in contas.items()}
    TrocaDeEmail.objects.filter(usuario=contas["vencido"]).update(expira_em=timezone.now())
    assert _confirmar(links["usado"]).status_code == 204
    _link(client_admin, contas["cancelado"], "outro@novo.exemplo")
    client_admin.post(f"{USUARIOS}{contas['inativo'].id}/desativar/")
    with mock.patch("django.core.signing.time.time", return_value=time.time() - 25 * 60 * 60):
        links["assinatura"] = tokens.gerar_token_da_troca(
            TrocaDeEmail.objects.get(usuario=contas["assinatura"]).id
        )
    links["inexistente"] = tokens.gerar_token_da_troca(uuid.uuid4())
    links["de outra coisa"] = tokens.gerar_token_de_verificacao(admin)
    links["adulterado"] = links["cancelado"][:-1] + ("A" if links["cancelado"][-1] != "A" else "B")
    links["lixo"] = "lixo"

    respostas = {}
    for n, (nome, link) in enumerate(links.items()):
        # Um lugar por link: o limite por IP não é o que se confere aqui.
        cliente = APIClient(REMOTE_ADDR=f"203.0.113.{n + 1}")
        respostas[nome] = [
            cliente.post(CONSULTAR, {"token": link}),
            _confirmar(link, SENHA, cliente),
            _confirmar(link, ERRADA, cliente),
            _confirmar(link, None, cliente),
        ]

    vistas = {(r.status_code, r.content) for lista in respostas.values() for r in lista}
    assert len(vistas) == 1, respostas
    ((status, corpo),) = vistas
    assert status == 400
    assert b"LINK_INVALIDO" in corpo


def test_o_link_invalido_nao_gasta_tentativa_de_senha(client_admin: APIClient, diretor: Usuario) -> None:
    antigo = _link(client_admin, diretor, "primeiro@novo.exemplo")
    novo = _link(client_admin, diretor)
    for _vez in range(6):
        _confirmar(antigo, ERRADA)

    assert _confirmar(novo).status_code == 204


def test_o_endereco_tomado_por_outra_conta_recusa_e_encerra_o_pedido(
    client_admin: APIClient, diretor: Usuario
) -> None:
    token = _link(client_admin, diretor)
    outra = criar_diretor("caio")
    Usuario.objects.filter(pk=outra.pk).update(email="Beatriz@Novo.exemplo")

    resposta = _confirmar(token)

    assert (resposta.status_code, resposta.json()["error"]["code"]) == (409, "EMAIL_EM_USO")
    assert _nada_mudou(diretor)
    troca = TrocaDeEmail.objects.get()
    assert (troca.situacao, troca.email_novo) == ("CANCELADA", "")
    assert _confirmar(token).json()["error"]["code"] == "LINK_INVALIDO"


def test_desativar_a_conta_cancela_a_troca_e_reativar_nao_a_devolve(
    client_admin: APIClient, diretor: Usuario
) -> None:
    token = _link(client_admin, diretor)

    client_admin.post(f"{USUARIOS}{diretor.id}/desativar/")
    client_admin.post(f"{USUARIOS}{diretor.id}/reativar/")

    troca = TrocaDeEmail.objects.get()
    assert (troca.situacao, troca.email_novo) == ("CANCELADA", "")
    assert troca.encerrada_em is not None
    assert _confirmar(token).json()["error"]["code"] == "LINK_INVALIDO"


def test_quem_confirma_ja_logado_na_conta_sai_dela(client_admin: APIClient, diretor: Usuario) -> None:
    token = _link(client_admin, diretor)
    navegador = APIClient()
    entrar(navegador, "bia")

    # Sem sair da sessão antes de responder, o middleware daria 400 com a troca já feita.
    assert _confirmar(token, client=navegador).status_code == 204

    assert navegador.get(SESSAO).json() == {"usuario": None}
    assert not any(s.get_decoded().get("_auth_user_id") == str(diretor.id) for s in Session.objects.all())


def test_confirmar_no_navegador_de_outra_pessoa_nao_mexe_na_sessao_dela(
    client_admin: APIClient, admin: Usuario, diretor: Usuario
) -> None:
    token = _link(client_admin, diretor)

    assert _confirmar(token, client=client_admin).status_code == 204

    assert client_admin.get(SESSAO).json()["usuario"]["id"] == str(admin.id)


@pytest.mark.parametrize("rota", [CONSULTAR, CONFIRMAR])
def test_as_rotas_abertas_exigem_csrf_contam_por_lugar_e_nao_existem_no_app(rota: str) -> None:
    sem_csrf = APIClient(enforce_csrf_checks=True).post(rota, {"token": "x", "senha": SENHA})
    assert (sem_csrf.status_code, sem_csrf.json()["error"]["code"]) == (403, "CSRF_FAILED")

    corpo = {"token": "x"}
    assert [APIClient().post(rota, corpo).status_code for _ in range(21)] == [400] * 20 + [429]

    assert APIClient().post(rota.replace("/acesso/", "/acesso/app/"), corpo).status_code == 404


# O que fica escrito.


def test_nada_pessoal_nem_o_token_vai_para_auditoria_log_ou_fila(
    client_admin: APIClient, diretor: Usuario, caplog: pytest.LogCaptureFixture
) -> None:
    tarefas = (
        tasks.enviar_link_da_troca_de_email,
        tasks.enviar_aviso_de_troca_pedida,
        tasks.enviar_aviso_de_troca_concluida,
    )
    fila: list[Any] = []

    def espiar(tarefa: Any) -> Any:
        original = tarefa.delay

        def publicar(*args: Any) -> None:
            fila.append(args)
            original(*args)

        return mock.patch.object(tarefa, "delay", side_effect=publicar)

    with caplog.at_level(logging.DEBUG), espiar(tarefas[0]), espiar(tarefas[1]), espiar(tarefas[2]):
        token = _link(client_admin, diretor)
        APIClient().post(CONSULTAR, {"token": token})
        _confirmar(token, ERRADA)
        assert _confirmar(token).status_code == 204
        _confirmar(token)

    troca = TrocaDeEmail.objects.get()
    assert fila == [(str(troca.id),)] * 3
    escrito = f"{caplog.text} {auditoria.historico_dos_tipos(['usuario'])} {fila}"
    for segredo in (ANTIGO, NOVO, "Diretor bia", token, SENHA, ERRADA):
        assert segredo not in escrito


@pytest.mark.parametrize(
    "enviar", [emails.enviar_link_da_troca, emails.avisar_troca_pedida, emails.avisar_troca_concluida]
)
def test_a_falha_do_servidor_de_email_nao_leva_o_endereco_para_o_log(
    client_admin: APIClient, diretor: Usuario, enviar: Any, caplog: pytest.LogCaptureFixture
) -> None:
    _pedir(client_admin, diretor)
    troca = TrocaDeEmail.objects.get()
    if enviar is emails.avisar_troca_concluida:
        troca.encerrar(SituacaoDaTroca.CONFIRMADA, timezone.now(), email_anterior=ANTIGO)
        troca.save()
    recusa = SMTPRecipientsRefused({NOVO: (550, b"no such user"), ANTIGO: (550, b"no such user")})

    with mock.patch("django.core.mail.EmailMultiAlternatives.send", side_effect=recusa):
        try:
            enviar(troca.id)
        except Exception:
            logging.getLogger("worker").exception("a tarefa falhou")

    assert "SMTPRecipientsRefused" in caplog.text
    assert NOVO not in caplog.text
    assert ANTIGO not in caplog.text


def test_as_mensagens_de_troca_encerrada_nao_saem(client_admin: APIClient, diretor: Usuario) -> None:
    _link(client_admin, diretor)
    troca = TrocaDeEmail.objects.get()
    client_admin.post(f"{USUARIOS}{diretor.id}/desativar/")
    mail.outbox.clear()

    for enviar in (emails.enviar_link_da_troca, emails.avisar_troca_pedida, emails.avisar_troca_concluida):
        enviar(troca.id)
        enviar(uuid.uuid4())

    assert mail.outbox == []


# A rotina de hora em hora.


def test_a_rotina_vence_o_pedido_e_apaga_o_endereco(client_admin: APIClient, diretor: Usuario) -> None:
    _link(client_admin, diretor)
    troca = TrocaDeEmail.objects.get()

    correcao.arrumar_trocas_de_email(agora=troca.expira_em - timedelta(seconds=1))
    troca.refresh_from_db()
    assert troca.situacao == SituacaoDaTroca.PENDENTE

    for _vez in range(2):
        correcao.arrumar_trocas_de_email(agora=troca.expira_em)
        troca.refresh_from_db()
        assert (troca.situacao, troca.email_novo) == ("VENCIDA", "")
        assert troca.encerrada_em == troca.expira_em


def test_com_a_fila_fora_o_endereco_antigo_e_avisado_pela_rotina_uma_vez(
    client_admin: APIClient, diretor: Usuario
) -> None:
    token = _link(client_admin, diretor)
    with mock.patch.object(
        tasks.enviar_aviso_de_troca_concluida, "delay", side_effect=OperationalError("fora do ar")
    ):
        assert _confirmar(token).status_code == 204
    troca = TrocaDeEmail.objects.get()
    assert troca.email_anterior == ANTIGO
    assert troca.encerrada_em is not None
    mail.outbox.clear()

    # Logo depois da troca, a mensagem ainda pode estar na fila: a rotina espera, para não avisar em dobro.
    correcao.arrumar_trocas_de_email(agora=troca.encerrada_em + timedelta(minutes=1))
    assert mail.outbox == []
    for _vez in range(2):
        correcao.arrumar_trocas_de_email(agora=troca.encerrada_em + timedelta(hours=1))

    assert [m.to for m in mail.outbox] == [[ANTIGO]]
    troca.refresh_from_db()
    assert troca.email_anterior == ""


def test_sem_conseguir_avisar_o_endereco_antigo_e_apagado_em_um_dia(
    client_admin: APIClient, diretor: Usuario, caplog: pytest.LogCaptureFixture
) -> None:
    token = _link(client_admin, diretor)
    with mock.patch.object(tasks.enviar_aviso_de_troca_concluida, "delay"):
        _confirmar(token)
    troca = TrocaDeEmail.objects.get()
    assert troca.encerrada_em is not None
    mail.outbox.clear()

    correcao.arrumar_trocas_de_email(agora=troca.encerrada_em + timedelta(hours=24))

    troca.refresh_from_db()
    assert (troca.email_anterior, mail.outbox) == ("", [])
    assert "sem o aviso" in caplog.text
    assert ANTIGO not in caplog.text


def test_a_rotina_esta_agendada_e_a_tarefa_so_chama_o_servico(settings: Any) -> None:
    agendadas = {item["task"]: item["schedule"] for item in settings.CELERY_BEAT_SCHEDULE.values()}
    assert agendadas["acesso.arrumar_trocas_de_email"] == 60 * 60

    with mock.patch.object(correcao, "arrumar_trocas_de_email") as servico:
        tasks.arrumar_trocas_de_email()

    servico.assert_called_once_with()
