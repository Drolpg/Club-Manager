"""O devedor fica sabendo que a cobrança dele foi isenta ou cancelada direto (RF-062, RF-063, RF-065).

É um aviso só, informativo, mesmo quando o questionamento aberto se fecha junto.
"""

import uuid
from collections.abc import Callable, Iterator
from datetime import timedelta
from typing import Any
from unittest import mock

import pytest
from django.core import mail
from django.utils import timezone

from acesso.services import usuarios
from financeiro import tipos
from financeiro.models import Cobranca, Questionamento
from financeiro.services import avisos, cobrancas, questionamentos
from financeiro.tests.apoio_concorrencia import admin_e_cliente, ao_mesmo_tempo, cruzar
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.conftest import (
    BASE_FIN,
    client,
    garantir_categoria,
    garantir_chave_pix,
    garantir_motivo,
    notificacoes_do,
    novo_diretor,
)
from kernel.dinheiro import Dinheiro

ISENTA = "A cobrança “Mensalidade” (R$ 1.234,50) foi isenta: você não precisa pagá-la."
CANCELADA = "A cobrança “Mensalidade” (R$ 1.234,50) foi cancelada (Lançada em dobro)."
JUNTO = " Seu questionamento foi encerrado junto."


@pytest.fixture
def _email_na_hora() -> Iterator[None]:
    """O e-mail é agendado para depois do commit, que não acontece dentro do teste."""
    with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
        yield


def _isentar(livro: Livro, cobranca: Cobranca) -> Any:
    return livro.c_fin.post(
        f"{BASE_FIN}cobrancas/{cobranca.id}/isentar/", {"justificativa": "Cuida do campo"}, format="json"
    )


def _cancelar(livro: Livro, cobranca: Cobranca) -> Any:
    motivo = garantir_motivo(livro.c_admin, tipos.DECISAO_COBRANCA_CANCELAR, "Lançada em dobro")
    return livro.c_fin.post(
        f"{BASE_FIN}cobrancas/{cobranca.id}/cancelar/",
        {"motivo_id": motivo, "texto": "Conferido com o tesoureiro"},
        format="json",
    )


def _da_cobranca(usuario: Any, cobranca: Cobranca) -> list[dict[str, Any]]:
    """Os avisos do encerramento: fora o da criação da cobrança."""
    return [
        n
        for n in notificacoes_do(client(usuario))
        if n["item_id"] == str(cobranca.id) and n["tipo"] != tipos.NOTIF_COBRANCA_CRIADA
    ]


CASOS = [
    pytest.param(_isentar, "Cobrança isenta", ISENTA, id="isentar"),
    pytest.param(_cancelar, "Cobrança cancelada", CANCELADA, id="cancelar"),
]


@pytest.mark.django_db
@pytest.mark.usefixtures("_email_na_hora")
@pytest.mark.parametrize("questionada", [False, True])
@pytest.mark.parametrize(("encerrar", "titulo", "texto"), CASOS)
def test_o_devedor_recebe_um_aviso_so(
    encerrar: Callable[[Livro, Cobranca], Any], titulo: str, texto: str, questionada: bool
) -> None:
    livro = Livro()
    cobranca = livro.cobranca("1234.50")
    if questionada:
        questionamentos.questionar(ator_id=livro.devedor.id, cobranca_id=cobranca.id, texto="Já paguei")
    antes = {u.id: len(_da_cobranca(u, cobranca)) for u in (livro.admin, livro.fin)}
    mail.outbox.clear()

    resposta = encerrar(livro, cobranca)

    assert resposta.status_code == 200, resposta.content
    [aviso] = _da_cobranca(livro.devedor, cobranca)
    esperado = texto + (JUNTO if questionada else "")
    assert (aviso["titulo"], aviso["texto"]) == (titulo, esperado)
    assert aviso["pede_acao"] is False
    assert (aviso["item_tipo"], aviso["caminho"]) == ("cobranca", f"/cobrancas/{cobranca.id}")
    [email] = mail.outbox
    assert (email.subject, email.to) == (titulo, [livro.devedor.email])
    assert esperado in email.body
    # A justificativa da isenção e o texto livre do cancelamento ficam na cobrança, e não no aviso.
    for reservado in ("Cuida do campo", "Conferido com o tesoureiro"):
        assert reservado not in f"{aviso['texto']} {email.body}"
    assert {u.id: len(_da_cobranca(u, cobranca)) for u in (livro.admin, livro.fin)} == antes
    if questionada:
        assert Questionamento.objects.get(cobranca=cobranca).situacao == "DECIDIDO"


@pytest.mark.django_db
@pytest.mark.parametrize(("encerrar", "titulo", "texto"), CASOS)
def test_a_recusa_nao_avisa_de_novo(
    encerrar: Callable[[Livro, Cobranca], Any], titulo: str, texto: str
) -> None:
    livro = Livro()
    cobranca = livro.cobranca("1234.50")
    encerrar(livro, cobranca)

    assert _isentar(livro, cobranca).status_code == 422
    cancelar = f"{BASE_FIN}cobrancas/{cobranca.id}/cancelar/"
    assert livro.c_fin.post(cancelar, {"motivo_id": str(livro.m_can_c)}, format="json").status_code == 422

    assert [n["texto"] for n in _da_cobranca(livro.devedor, cobranca)] == [texto]


@pytest.mark.django_db
@pytest.mark.parametrize("decisao", ["ISENTAR", "CANCELAR"])
def test_decidir_o_questionamento_continua_com_o_aviso_dele_e_so_ele(decisao: str) -> None:
    livro = Livro()
    cobranca = livro.cobranca()
    questionamentos.questionar(ator_id=livro.devedor.id, cobranca_id=cobranca.id, texto="Já paguei")
    motivo = garantir_motivo(livro.c_admin, tipos.DECISAO_QUESTIONAMENTO_DECIDIR)

    questionamentos.decidir(
        ator_id=livro.admin.id, cobranca_id=cobranca.id, decisao=decisao, motivo_id=uuid.UUID(motivo)
    )

    avisos_dele = [n["tipo"] for n in _da_cobranca(livro.devedor, cobranca)]
    assert avisos_dele == [tipos.NOTIF_QUESTIONAMENTO_DECIDIDO]


@pytest.mark.django_db
@pytest.mark.parametrize(("encerrar", "titulo", "texto"), CASOS)
def test_o_devedor_desativado_nao_recebe(
    encerrar: Callable[[Livro, Cobranca], Any], titulo: str, texto: str
) -> None:
    livro = Livro()
    cobranca = livro.cobranca()
    usuarios.desativar(ator=livro.admin, usuario_id=livro.devedor.id)

    assert encerrar(livro, cobranca).status_code == 200

    usuarios.reativar(ator=livro.admin, usuario_id=livro.devedor.id)
    assert _da_cobranca(livro.devedor, cobranca) == []


# Duas pessoas ao mesmo tempo, em duas transações reais.


class _Disputa:
    """Uma cobrança questionada que duas pessoas tentam encerrar. Os cadastros são criados aqui."""

    def __init__(self) -> None:
        self.admin, c_admin = admin_e_cliente()
        self.devedor = novo_diretor("dev")
        cobranca = cobrancas.criar_avulsa(
            ator_id=self.admin.id,
            devedor_id=self.devedor.id,
            categoria_id=uuid.UUID(garantir_categoria(c_admin)),
            descricao="Mensalidade",
            valor=Dinheiro("50.00"),
            vencimento=timezone.localdate() + timedelta(days=10),
            chave_pix_id=uuid.UUID(garantir_chave_pix(c_admin)),
        )
        self.id = cobranca.id
        questionamentos.questionar(ator_id=self.devedor.id, cobranca_id=self.id, texto="Já paguei")
        self._cancelamento = uuid.UUID(garantir_motivo(c_admin, tipos.DECISAO_COBRANCA_CANCELAR))
        self._decisao = uuid.UUID(garantir_motivo(c_admin, tipos.DECISAO_QUESTIONAMENTO_DECIDIR))

    def isentar(self) -> None:
        cobrancas.isentar(ator_id=self.admin.id, cobranca_id=self.id, justificativa="Ajuda o clube")

    def cancelar(self) -> None:
        cobrancas.cancelar(ator_id=self.admin.id, cobranca_id=self.id, motivo_id=self._cancelamento)

    def decidir(self) -> None:
        questionamentos.decidir(
            ator_id=self.admin.id, cobranca_id=self.id, decisao="ISENTAR", motivo_id=self._decisao
        )

    def desfecho(self) -> tuple[str, list[str]]:
        cobranca = Cobranca.objects.get(pk=self.id)
        return cobranca.situacao, [n["titulo"] for n in _da_cobranca(self.devedor, cobranca)]


@pytest.mark.django_db(transaction=True)
def test_cancelar_durante_a_isencao_espera_e_so_a_isencao_avisa() -> None:
    disputa = _Disputa()

    resultados = cruzar(
        disputa.isentar, disputa.cancelar, modulo=avisos, funcao="cobranca_isenta_ou_cancelada"
    )

    assert resultados == ("sucesso", "NAO_PODE_CANCELAR")
    assert disputa.desfecho() == ("ISENTA", ["Cobrança isenta"])


@pytest.mark.django_db(transaction=True)
def test_decidir_o_questionamento_durante_o_cancelamento_nao_gera_outro_aviso() -> None:
    disputa = _Disputa()

    resultados = cruzar(
        disputa.cancelar, disputa.decidir, modulo=avisos, funcao="cobranca_isenta_ou_cancelada"
    )

    assert resultados == ("sucesso", "SEM_QUESTIONAMENTO_ABERTO")
    assert disputa.desfecho() == ("CANCELADA", ["Cobrança cancelada"])


@pytest.mark.django_db(transaction=True)
def test_isentar_durante_a_decisao_do_questionamento_nao_gera_outro_aviso() -> None:
    disputa = _Disputa()

    resultados = cruzar(disputa.decidir, disputa.isentar, modulo=avisos, funcao="questionamento_decidido")

    assert resultados == ("sucesso", "NAO_PODE_ISENTAR")
    assert disputa.desfecho() == ("ISENTA", ["Questionamento decidido"])


@pytest.mark.django_db(transaction=True)
def test_isentar_e_cancelar_juntos_deixam_um_passar_e_um_aviso() -> None:
    disputa = _Disputa()

    resultados = ao_mesmo_tempo(disputa.isentar, disputa.cancelar)

    assert (resultados, disputa.desfecho()) in [
        (("sucesso", "NAO_PODE_CANCELAR"), ("ISENTA", ["Cobrança isenta"])),
        (("NAO_PODE_ISENTAR", "sucesso"), ("CANCELADA", ["Cobrança cancelada"])),
    ]
