"""Regras puras da sessão do aplicativo: token de acesso, prazo sem uso, último uso e limite (ADR-023)."""

import string
import uuid
from datetime import UTC, datetime, timedelta

from acesso.domain import sessao_do_aplicativo as regras
from acesso.domain import token_de_acesso

AGORA = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)
_ALFABETO = set(string.ascii_letters + string.digits + "-_")


def test_token_tem_o_prefixo_de_tipo_e_256_bits() -> None:
    token = token_de_acesso.gerar()

    assert token.startswith("cma_")
    assert len(token) == 47
    assert set(token.removeprefix("cma_")) <= _ALFABETO


def test_dois_tokens_gerados_sao_diferentes() -> None:
    assert token_de_acesso.gerar() != token_de_acesso.gerar()


def test_token_gerado_tem_formato_valido() -> None:
    assert token_de_acesso.formato_valido(token_de_acesso.gerar())


def test_formato_invalido_e_recusado_antes_de_consultar() -> None:
    valido = token_de_acesso.gerar()

    assert not token_de_acesso.formato_valido("")
    assert not token_de_acesso.formato_valido("xyz_" + valido.removeprefix("cma_"))
    assert not token_de_acesso.formato_valido(valido[:-1])
    assert not token_de_acesso.formato_valido(valido + "a")
    assert not token_de_acesso.formato_valido(valido[:-1] + "=")
    assert not token_de_acesso.formato_valido(valido[:-1] + "\n")


def test_hash_do_token_e_sha256_hexadecimal_e_estavel() -> None:
    token = token_de_acesso.gerar()

    resumo = token_de_acesso.hash_do_token(token)

    assert len(resumo) == 64
    assert set(resumo) <= set("0123456789abcdef")
    assert resumo == token_de_acesso.hash_do_token(token)
    assert resumo != token_de_acesso.hash_do_token(token_de_acesso.gerar())


def test_prazo_limite_e_intervalo_fixados_pelo_dono() -> None:
    assert timedelta(days=30) == regras.PRAZO_SEM_USO
    assert regras.LIMITE_DE_SESSOES == 5
    assert timedelta(minutes=5) == regras.INTERVALO_DO_ULTIMO_USO


def test_sessao_vale_ate_o_ultimo_instante_do_prazo_sem_uso() -> None:
    ultimo_uso = AGORA - regras.PRAZO_SEM_USO

    assert regras.vale(agora=AGORA, ultimo_uso_em=ultimo_uso, encerrada_em=None)
    assert regras.vale(agora=AGORA - timedelta(seconds=1), ultimo_uso_em=ultimo_uso, encerrada_em=None)
    assert not regras.vale(agora=AGORA + timedelta(seconds=1), ultimo_uso_em=ultimo_uso, encerrada_em=None)


def test_sessao_encerrada_nunca_vale() -> None:
    assert not regras.vale(agora=AGORA, ultimo_uso_em=AGORA, encerrada_em=AGORA)


def test_vencimento_e_o_ultimo_uso_mais_o_prazo() -> None:
    assert regras.vence_em(AGORA) == AGORA + timedelta(days=30)


def test_ultimo_uso_so_e_gravado_depois_do_intervalo() -> None:
    assert not regras.precisa_gravar_uso(agora=AGORA, ultimo_uso_em=AGORA - timedelta(minutes=4, seconds=59))
    assert regras.precisa_gravar_uso(agora=AGORA, ultimo_uso_em=AGORA - timedelta(minutes=5))


def _ativas(quantas: int) -> list[tuple[uuid.UUID, datetime]]:
    return [(uuid.uuid7(), AGORA - timedelta(hours=quantas - i)) for i in range(quantas)]


def test_abaixo_do_limite_nenhuma_sessao_sai() -> None:
    assert regras.excedentes(_ativas(3)) == []
    assert regras.excedentes(_ativas(4)) == []


def test_no_limite_sai_a_de_ultimo_uso_mais_antigo() -> None:
    ativas = _ativas(5)

    assert regras.excedentes(ativas) == [ativas[0][0]]


def test_acima_do_limite_saem_as_mais_antigas_ate_a_nova_caber() -> None:
    ativas = _ativas(6)

    assert regras.excedentes(ativas) == [ativas[0][0], ativas[1][0]]


def test_empate_de_ultimo_uso_e_decidido_pelo_id() -> None:
    menor, maior = sorted([uuid.uuid7(), uuid.uuid7()])
    ativas = [(maior, AGORA), (menor, AGORA), *[(uuid.uuid7(), AGORA + timedelta(hours=1)) for _ in range(3)]]

    assert regras.excedentes(ativas) == [menor]
