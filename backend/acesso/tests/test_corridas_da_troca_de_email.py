"""A troca do e-mail contra tudo o que pode acontecer ao mesmo tempo, com transações reais no PostgreSQL."""

from collections.abc import Callable
from typing import Any

import pytest
from django.contrib.auth import SESSION_KEY
from django.contrib.sessions.backends.base import UpdateError
from django.contrib.sessions.backends.db import SessionStore
from django.contrib.sessions.models import Session
from django.db import transaction
from django.http import HttpRequest
from django.test import RequestFactory

from acesso.google import IdentidadeGoogle
from acesso.models import (
    ModoDeEntrada,
    SessaoDoAplicativo,
    Situacao,
    SituacaoDaTroca,
    TrocaDeEmail,
    Usuario,
)
from acesso.services import correcao, google, senha, sessao, sessao_do_aplicativo, tokens, usuarios
from acesso.tests.conftest import SENHA, criar_diretor
from kernel.errors import BusinessError
from tests.concorrencia import SUCESSO, cruzar

pytestmark = pytest.mark.django_db(transaction=True)

ANTIGO = "bia@exemplo.com"
NOVO = "beatriz@novo.exemplo"
GOOGLE_ANTIGO = IdentidadeGoogle(sub="google-antigo", email=ANTIGO, nome="Bia")


@pytest.fixture
def ana() -> Usuario:
    return _admin("adm.ana")


@pytest.fixture
def bia() -> Usuario:
    return criar_diretor("bia")


def _admin(nome_de_usuario: str) -> Usuario:
    usuario = criar_diretor(nome_de_usuario)
    usuario.tornar_admin()
    usuario.save(update_fields=["admin"])
    return usuario


def _pedir(ator: Usuario, alvo: Usuario, email: str = NOVO) -> str:
    correcao.pedir_troca_de_email(ator=ator, usuario_id=alvo.id, email=email)
    return tokens.gerar_token_da_troca(
        TrocaDeEmail.objects.get(usuario=alvo, situacao=SituacaoDaTroca.PENDENTE).id
    )


def _confirmar(token: str) -> Callable[[], Any]:
    return lambda: correcao.confirmar_troca_de_email(token=token, senha=SENHA, origem="203.0.113.7")


def _requisicao() -> HttpRequest:
    requisicao = RequestFactory().post("/")
    requisicao.session = SessionStore()
    return requisicao


def _sessoes_do_site(usuario: Usuario) -> int:
    return sum(s.get_decoded().get(SESSION_KEY) == str(usuario.id) for s in Session.objects.all())


def _email(usuario: Usuario) -> str:
    return Usuario.objects.get(pk=usuario.pk).email


def test_duas_confirmacoes_do_mesmo_link_so_uma_vale(ana: Usuario, bia: Usuario) -> None:
    token = _pedir(ana, bia)

    assert cruzar(_confirmar(token), _confirmar(token)) == "LINK_INVALIDO"

    assert _email(bia) == NOVO
    assert TrocaDeEmail.objects.get().situacao == SituacaoDaTroca.CONFIRMADA


def test_a_desativacao_que_chega_antes_impede_a_confirmacao(ana: Usuario, bia: Usuario) -> None:
    token = _pedir(ana, bia)

    segunda = cruzar(lambda: usuarios.desativar(ator=ana, usuario_id=bia.id), _confirmar(token))

    assert segunda == "LINK_INVALIDO"
    assert _email(bia) == ANTIGO


def test_a_desativacao_que_chega_depois_ainda_desativa(ana: Usuario, bia: Usuario) -> None:
    token = _pedir(ana, bia)

    segunda = cruzar(_confirmar(token), lambda: usuarios.desativar(ator=ana, usuario_id=bia.id))

    assert segunda == SUCESSO
    bia.refresh_from_db()
    assert (bia.email, bia.situacao) == (NOVO, Situacao.INATIVO)
    assert TrocaDeEmail.objects.get().situacao == SituacaoDaTroca.CONFIRMADA


def test_o_pedido_novo_que_chega_antes_derruba_o_link_antigo(ana: Usuario, bia: Usuario) -> None:
    antigo = _pedir(ana, bia, "primeiro@novo.exemplo")

    assert cruzar(lambda: _pedir(ana, bia), _confirmar(antigo)) == "LINK_INVALIDO"

    assert _email(bia) == ANTIGO


def test_o_pedido_novo_que_chega_depois_nao_desfaz_a_troca_feita(ana: Usuario, bia: Usuario) -> None:
    antigo = _pedir(ana, bia, "primeiro@novo.exemplo")

    assert cruzar(_confirmar(antigo), lambda: _pedir(ana, bia)) == SUCESSO

    assert _email(bia) == "primeiro@novo.exemplo"
    assert set(TrocaDeEmail.objects.values_list("situacao", flat=True)) == {"CONFIRMADA", "PENDENTE"}


def test_dois_pedidos_juntos_deixam_um_pendente(ana: Usuario, bia: Usuario) -> None:
    segunda = cruzar(lambda: _pedir(ana, bia, "primeiro@novo.exemplo"), lambda: _pedir(ana, bia))

    assert segunda == SUCESSO
    assert TrocaDeEmail.objects.get(situacao=SituacaoDaTroca.PENDENTE).email_novo == NOVO


def _cadastrar_com_o_endereco() -> None:
    with transaction.atomic():
        usuarios.criar_usuario(
            nome="Caio",
            nome_de_usuario="caio",
            email=NOVO.upper(),
            telefone="",
            senha=SENHA,
            situacao=Situacao.AGUARDANDO_VERIFICACAO,
        )


def test_o_cadastro_que_chega_antes_fica_com_o_endereco(ana: Usuario, bia: Usuario) -> None:
    token = _pedir(ana, bia)

    assert cruzar(_cadastrar_com_o_endereco, _confirmar(token)) == "EMAIL_EM_USO"

    assert Usuario.objects.filter(email__iexact=NOVO).count() == 1
    assert _email(bia) == ANTIGO
    # A recusa também encerra o pedido, apesar do erro.
    assert TrocaDeEmail.objects.get().situacao == SituacaoDaTroca.CANCELADA


def test_o_cadastro_que_chega_depois_e_recusado(ana: Usuario, bia: Usuario) -> None:
    token = _pedir(ana, bia)

    assert cruzar(_confirmar(token), _cadastrar_com_o_endereco) == "EMAIL_EM_USO"

    assert Usuario.objects.filter(email__iexact=NOVO).count() == 1
    assert _email(bia) == NOVO


def test_a_senha_redefinida_entre_a_conferencia_e_a_trava_nao_conclui(ana: Usuario, bia: Usuario) -> None:
    token = _pedir(ana, bia)
    recuperacao = senha.gerar_token_de_recuperacao(bia)

    segunda = cruzar(
        lambda: senha.redefinir(token=recuperacao, senha="outra-frase-bem-comprida"), _confirmar(token)
    )

    assert segunda == "VALIDATION_ERROR"
    assert _email(bia) == ANTIGO


def test_o_link_de_senha_que_espera_a_troca_deixa_de_valer(ana: Usuario, bia: Usuario) -> None:
    token = _pedir(ana, bia)
    recuperacao = senha.gerar_token_de_recuperacao(bia)

    segunda = cruzar(
        _confirmar(token), lambda: senha.redefinir(token=recuperacao, senha="outra-frase-bem-comprida")
    )

    assert segunda == "LINK_INVALIDO"
    assert Usuario.objects.get(pk=bia.pk).check_password(SENHA)


def test_o_google_antigo_ja_aceito_nao_abre_sessao_depois_da_troca(ana: Usuario, bia: Usuario) -> None:
    """O Google respondeu antes da troca; a sessão só seria aberta depois dela."""
    aceito = google.entrar(GOOGLE_ANTIGO)
    token = _pedir(ana, bia)

    segunda = cruzar(_confirmar(token), lambda: sessao.abrir_no_site(_requisicao(), aceito))

    assert segunda == "CREDENCIAIS_INVALIDAS"
    assert _sessoes_do_site(bia) == 0


def test_a_sessao_que_esta_nascendo_e_encerrada_pela_troca(ana: Usuario, bia: Usuario) -> None:
    """A sessão é gravada na mesma transação da trava: a confirmação, que esperava, já a encontra."""
    aceito = google.entrar(GOOGLE_ANTIGO)
    token = _pedir(ana, bia)
    vistas: list[int] = []

    def abrir() -> None:
        sessao.abrir_no_site(_requisicao(), aceito)
        vistas.append(_sessoes_do_site(bia))

    assert cruzar(abrir, _confirmar(token)) == SUCESSO

    assert vistas == [1]
    assert _sessoes_do_site(bia) == 0


def test_a_entrada_pelo_google_que_espera_a_troca_nao_acha_mais_a_conta(ana: Usuario, bia: Usuario) -> None:
    google.entrar(GOOGLE_ANTIGO)
    token = _pedir(ana, bia)

    assert cruzar(_confirmar(token), lambda: google.entrar(GOOGLE_ANTIGO)) == "ACESSO_SO_POR_CONVITE"

    assert Usuario.objects.get(pk=bia.pk).google_sub is None


def test_a_sessao_do_aplicativo_que_esta_nascendo_tambem_cai(ana: Usuario, bia: Usuario) -> None:
    token = _pedir(ana, bia)

    def abrir() -> None:
        sessao_do_aplicativo.abrir(
            usuario=google.entrar(GOOGLE_ANTIGO),
            instalacao_id=bia.id,
            plataforma="ANDROID",
            modelo="Pixel 8",
            modo=ModoDeEntrada.GOOGLE,
        )

    assert cruzar(abrir, _confirmar(token)) == SUCESSO

    assert SessaoDoAplicativo.objects.get().motivo_do_encerramento == "EMAIL_ALTERADO"


def test_a_requisicao_em_curso_nao_recria_a_sessao_apagada(ana: Usuario, bia: Usuario) -> None:
    requisicao = _requisicao()
    sessao.abrir_no_site(requisicao, bia)
    _confirmar(_pedir(ana, bia))()

    # É o que o middleware faz no fim de cada requisição.
    with pytest.raises(UpdateError):
        requisicao.session.save()

    assert _sessoes_do_site(bia) == 0


def test_a_conta_desativada_ou_com_senha_nova_nao_abre_sessao_com_a_leitura_antiga(bia: Usuario) -> None:
    lida = Usuario.objects.get(pk=bia.pk)
    bia.set_password("outra-frase-bem-comprida")
    bia.save(update_fields=["password"])
    with pytest.raises(BusinessError, match="inválidos"):
        sessao.abrir_no_site(_requisicao(), lida)

    lida = Usuario.objects.get(pk=bia.pk)
    Usuario.objects.filter(pk=bia.pk).update(situacao=Situacao.INATIVO)
    with pytest.raises(BusinessError, match="inválidos"):
        sessao.abrir_no_site(_requisicao(), lida)

    assert _sessoes_do_site(bia) == 0


def test_o_admin_que_acabou_de_perder_o_papel_nao_pede(ana: Usuario, bia: Usuario) -> None:
    outro = _admin("adm.beto")

    segunda = cruzar(
        lambda: usuarios.remover_admin(ator=ana, usuario_id=outro.id), lambda: _pedir(outro, bia)
    )

    assert segunda == "PERMISSION_DENIED"
    assert not TrocaDeEmail.objects.exists()
