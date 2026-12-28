"""O lembrete sai a três dias do vencimento ou na primeira passada depois disso, com os dias certos (RF-123).

A cobrança criada em cima da hora, ou a passada que o servidor perdeu, não deixa ninguém sem aviso.
"""

from datetime import timedelta

import pytest

from financeiro import tipos
from financeiro.services import rotina_diaria
from financeiro.tests.conftest import criar_cobranca, hoje_local, notificacoes_do
from financeiro.tests.test_parte5_inadimplencia import _cenario

pytestmark = pytest.mark.django_db


@pytest.mark.parametrize(
    ("faltam", "titulo"),
    [
        (4, None),
        (3, "Cobrança vence em 3 dias"),
        (2, "Cobrança vence em 2 dias"),
        (1, "Cobrança vence amanhã"),
        (0, None),
    ],
)
def test_o_lembrete_diz_quantos_dias_faltam(faltam: int, titulo: str | None) -> None:
    ctx = _cenario()
    vencimento = hoje_local() + timedelta(days=10)
    criar_cobranca(
        ctx["c_emissor"], devedor_id=ctx["devedor"].id, categoria_id=ctx["cat_id"], vencimento=vencimento
    )

    rotina_diaria.executar(vencimento - timedelta(days=faltam))

    titulos = [
        n["titulo"] for n in notificacoes_do(ctx["c_devedor"]) if n["tipo"] == tipos.NOTIF_LEMBRETE_3_DIAS
    ]
    assert titulos == ([titulo] if titulo else [])
