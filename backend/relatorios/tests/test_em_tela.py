"""O relatório na tela (RF-205, RN-058, ADR-036): os números do arquivo, sem pedido, fila nem arquivo."""

import csv
import io
from collections.abc import Iterator
from datetime import date
from decimal import Decimal
from typing import Any
from unittest import mock

import pytest
from django.core.files.storage import default_storage
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from auditoria import public as auditoria
from kernel.errors import BusinessError
from relatorios import tipos
from relatorios.domain import parametros
from relatorios.domain.csv_seguro import formatar_para_csv
from relatorios.domain.documento import Cabecalho, Coluna, Documento, Tabela, TipoDeColuna
from relatorios.domain.parametros import ParametroInvalido, limitar_na_tela
from relatorios.domain.pedido import Formato
from relatorios.escritores.csv import escrever_csv
from relatorios.models import PedidoDeRelatorio
from relatorios.services import em_tela, leitura
from relatorios.tests.apoio_conteudo import AGORA, HOJE, OUT, Massa, relogio_fixo
from relatorios.tests.apoio_dashboard import cliente, local
from relatorios.tests.apoio_dashboard import diretor as diretor_com_cargo
from tests import apoio
from tests.apoio import Usuario

ROTA = "/api/v1/relatorios/em-tela/"
PERIODOS: dict[str, dict[str, str]] = {
    "EXTRATO": OUT,
    "BALANCETE": OUT,
    "INADIMPLENCIA": {},
    "EVENTOS": {"mes": "2026-10"},
    "PRESTACAO_DE_CONTAS": {"de": "2026-10-01", "ate": "2026-11-30", "so_pendentes": "true"},
    "FLUXO_DE_CAIXA": {"de": "2026-10", "ate": "2026-11"},
}
GRANDE = "TESTE_DA_TELA"


@pytest.fixture
def _relogio() -> Iterator[None]:
    with relogio_fixo():
        yield


@pytest.fixture
def massa(_relogio: None, db: None) -> Massa:
    return Massa()


@pytest.fixture
def gestor(diretor: Usuario) -> Usuario:
    apoio.dar_cargo(diretor)
    return diretor


@pytest.fixture
def relatorio_grande() -> Iterator[None]:
    colunas = (Coluna("Número", TipoDeColuna.INTEIRO), Coluna("Texto", TipoDeColuna.TEXTO))
    documento = Documento(
        titulo="Grande",
        parametros="Tudo",
        resumo=(),
        tabelas=(
            Tabela("Primeira", colunas, tuple((n, f"linha {n}") for n in range(250))),
            Tabela("Segunda", colunas, ((1, None),)),
            Tabela("Vazia", colunas, ()),
        ),
    )
    tipos.registrar_tipo_de_relatorio(
        tipos.TipoDeRelatorio(
            GRANDE, "Grande", (Formato.CSV,), lambda _id: True, parametros.nenhum, lambda _p, _c: [documento]
        )
    )
    yield
    tipos.remover_tipo_de_relatorio(GRANDE)


def _ver(usuario: Usuario, tipo: str, **consulta: Any) -> Any:
    return cliente(usuario).get(ROTA, {"tipo": tipo, **consulta})


def _codigo(resposta: Any) -> tuple[int, str]:
    return resposta.status_code, resposta.json()["error"]["code"]


def _documento(tipo: str, usuario: Usuario) -> Documento:
    relatorio = tipos.obter(tipo)
    assert relatorio is not None
    entrada: dict[str, Any] = dict(PERIODOS[tipo])
    if "so_pendentes" in entrada:
        entrada["so_pendentes"] = True
    normalizados = relatorio.validar_parametros(entrada, HOJE)
    contexto = tipos.Contexto(hoje=HOJE, agora=AGORA, usuario_id=usuario.id)
    [documento] = relatorio.montar(normalizados, contexto)
    return documento


def _como_no_csv(valor: Any, tipo: str) -> str:
    """O valor da resposta, lido como um cliente leria, no formato do CSV."""
    if valor is None:
        return formatar_para_csv(None, TipoDeColuna(tipo))
    lido = Decimal(valor) if tipo == "DINHEIRO" else date.fromisoformat(valor) if tipo == "DATA" else valor
    return formatar_para_csv(lido, TipoDeColuna(tipo))


# Os mesmos números -----------------------------------------------------------------------------------------


@pytest.mark.django_db
@pytest.mark.parametrize("tipo", PERIODOS)
def test_a_tela_mostra_o_que_o_arquivo_traz(massa: Massa, tipo: str) -> None:
    quem = massa.estornador
    resposta = _ver(quem, tipo, **PERIODOS[tipo])
    assert resposta.status_code == 200, resposta.content
    corpo = resposta.json()

    cabecalho = Cabecalho(gerado_em=AGORA, gerado_por="Quem pediu")
    arquivo = escrever_csv(_documento(tipo, quem), cabecalho).decode("utf-8-sig")
    linhas_do_csv = list(csv.reader(io.StringIO(arquivo), delimiter=";"))

    esperado = [["Relatório", corpo["titulo"]], ["Parâmetros", corpo["parametros"]]]
    esperado += [["Gerado em", "20/11/2026 10:00"], ["Gerado por", "Quem pediu"]]
    esperado += [[i["rotulo"], _como_no_csv(i["valor"], i["tipo"])] for i in corpo["resumo"]]
    for tabela in corpo["tabelas"]:
        esperado += [[], [tabela["titulo"]], [c["nome"] for c in tabela["colunas"]]]
        assert tabela["total_de_linhas"] == len(tabela["linhas"])
        esperado += [
            [_como_no_csv(v, c["tipo"]) for v, c in zip(linha, tabela["colunas"], strict=True)]
            for linha in tabela["linhas"]
        ]
    assert linhas_do_csv == esperado


@pytest.mark.django_db
def test_os_valores_saem_crus_e_com_o_estorno_no_meio(massa: Massa) -> None:
    corpo = _ver(massa.estornador, "EXTRATO", **OUT).json()

    assert (corpo["tipo"], corpo["titulo"]) == ("EXTRATO", "Extrato")
    assert corpo["resumo"][1] == {"rotulo": "Entradas", "valor": "100.00", "tipo": "DINHEIRO"}
    [tabela] = corpo["tabelas"]
    assert [linha[0] for linha in tabela["linhas"]] == [
        "2026-10-05",
        "2026-10-06",
        "2026-10-09",
        "2026-10-25",
    ]
    assert [linha[-1] for linha in tabela["linhas"]] == ["100.00", "1000.00", "-300.00", "-1000.00"]
    inadimplencia = _ver(massa.estornador, "INADIMPLENCIA").json()["tabelas"][0]
    assert inadimplencia["linhas"][0][3:] == ["2026-10-01", "50.00", 50, True, True]


@pytest.mark.django_db
def test_periodo_vazio_vem_sem_linhas(gestor: Usuario) -> None:
    corpo = _ver(gestor, "EXTRATO", mes="2026-01").json()

    assert corpo["tabelas"][0]["linhas"] == []
    assert corpo["tabelas"][0]["total_de_linhas"] == 0


# Quem pode -------------------------------------------------------------------------------------------------


@pytest.mark.django_db
def test_sem_sessao_e_401_e_sem_cargo_e_403_antes_de_olhar_os_parametros(diretor: Usuario) -> None:
    assert _codigo(APIClient().get(ROTA, {"tipo": "EXTRATO"})) == (401, "NOT_AUTHENTICATED")
    for tipo in PERIODOS:
        assert _codigo(_ver(diretor, tipo, de="errado")) == (403, "PERMISSION_DENIED")


@pytest.mark.django_db
def test_o_servico_recusa_quem_foi_desativado(gestor: Usuario, client_admin: APIClient) -> None:
    assert client_admin.post(f"/api/v1/acesso/usuarios/{gestor.id}/desativar/").status_code == 200

    with pytest.raises(BusinessError) as erro:
        em_tela.ver(gestor.id, tipo="EXTRATO", parametros={"mes": "2026-01"})
    assert erro.value.code == "PERMISSION_DENIED"


@pytest.mark.django_db
def test_a_lista_de_tipos_diz_quais_abrem_na_tela(gestor: Usuario) -> None:
    na_tela = {t["codigo"]: t["em_tela"] for t in cliente(gestor).get("/api/v1/relatorios/tipos/").json()}

    assert na_tela == {**dict.fromkeys(PERIODOS, True), "MEUS_DADOS": False}
    assert _erros(_ver(gestor, "MEUS_DADOS")) == {
        "tipo": ["Este relatório só sai em arquivo."],
    }


# Entrada ---------------------------------------------------------------------------------------------------


def _erros(resposta: Any) -> Any:
    assert _codigo(resposta) == (400, "VALIDATION_ERROR")
    return resposta.json()["error"]["details"]


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("consulta", "campo"),
    [
        ({"tipo": "NAO_EXISTE"}, "tipo"),
        ({}, "tipo"),
        ({"tipo": "EXTRATO"}, "de"),
        ({"tipo": "EXTRATO", "de": "2026-10-32", "ate": "2026-11-01"}, "de"),
        ({"tipo": "EXTRATO", "mes": "2026-10", "outra": "1"}, "outra"),
        ({"tipo": "PRESTACAO_DE_CONTAS", "mes": "2026-10", "so_pendentes": "talvez"}, "so_pendentes"),
        ({"tipo": "EXTRATO", "mes": "2026-10", "tabela": "x"}, "tabela"),
        ({"tipo": "EXTRATO", "mes": "2026-10", "tabela": "1"}, "tabela"),
        ({"tipo": "EXTRATO", "mes": "2026-10", "tabela": "-1"}, "tabela"),
        ({"tipo": "EXTRATO", "mes": "2026-10", "tabela": "0", "a_partir_de": "-1"}, "a_partir_de"),
        ({"tipo": "EXTRATO", "mes": "2026-10", "tabela": "0", "a_partir_de": "9" * 30}, "a_partir_de"),
        ({"tipo": "EXTRATO", "mes": "2026-10", "a_partir_de": "100"}, "a_partir_de"),
    ],
)
def test_entrada_invalida_e_400_no_campo(gestor: Usuario, consulta: dict[str, str], campo: str) -> None:
    assert list(_erros(cliente(gestor).get(ROTA, consulta))) == [campo]


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("tipo", "de", "ate"), [("EXTRATO", "2025-01-01", "2026-02-01"), ("FLUXO_DE_CAIXA", "2025-01", "2026-01")]
)
def test_mais_de_12_meses_so_em_arquivo(gestor: Usuario, tipo: str, de: str, ate: str) -> None:
    assert _erros(_ver(gestor, tipo, de=de, ate=ate)) == {
        "ate": ["Na tela cabem até 12 meses. Para um período maior, peça o PDF ou o CSV."]
    }


@pytest.mark.parametrize(
    ("de", "ate"),
    [
        ("2026-01-01", "2026-12-31"),
        # Do mesmo dia do ano anterior até hoje: "Últimos 12 meses".
        ("2025-12-31", "2026-12-31"),
        ("2028-02-29", "2029-02-28"),
    ],
)
def test_12_meses_cabem_na_tela(de: str, ate: str) -> None:
    limitar_na_tela({"de": de, "ate": ate})


@pytest.mark.parametrize(("de", "ate"), [("2025-12-31", "2027-01-01"), ("2028-02-29", "2029-03-01")])
def test_um_dia_a_mais_nao_cabe(de: str, ate: str) -> None:
    with pytest.raises(ParametroInvalido) as erro:
        limitar_na_tela({"de": de, "ate": ate})
    assert erro.value.campo == "ate"


# Em partes -------------------------------------------------------------------------------------------------


@pytest.mark.django_db
def test_cada_tabela_sai_em_partes_de_100_linhas(diretor: Usuario, relatorio_grande: None) -> None:
    primeira = _ver(diretor, GRANDE).json()["tabelas"]

    assert [(t["posicao"], len(t["linhas"]), t["total_de_linhas"]) for t in primeira] == [
        (0, 100, 250),
        (1, 1, 1),
        (2, 0, 0),
    ]
    assert primeira[1]["linhas"] == [[1, None]]

    vistas = list(primeira[0]["linhas"])
    for a_partir_de, quantas in ((100, 100), (200, 50), (300, 0)):
        [parte] = _ver(diretor, GRANDE, tabela=0, a_partir_de=a_partir_de).json()["tabelas"]
        assert (parte["posicao"], parte["a_partir_de"], len(parte["linhas"])) == (0, a_partir_de, quantas)
        assert parte["total_de_linhas"] == 250
        vistas += parte["linhas"]
    assert [linha[0] for linha in vistas] == list(range(250))


@pytest.mark.django_db
def test_a_versao_da_tabela_e_a_mesma_em_cada_parte_dela(diretor: Usuario, relatorio_grande: None) -> None:
    primeira, segunda, _ = _ver(diretor, GRANDE).json()["tabelas"]

    for a_partir_de in (0, 100, 200, 300):
        [parte] = _ver(diretor, GRANDE, tabela=0, a_partir_de=a_partir_de).json()["tabelas"]
        assert parte["versao"] == primeira["versao"]
    assert segunda["versao"] != primeira["versao"]


@pytest.mark.django_db
@pytest.mark.parametrize("tipo", PERIODOS)
def test_sem_mudanca_a_versao_nao_muda(massa: Massa, tipo: str) -> None:
    antes, depois = (_ver(massa.estornador, tipo, **PERIODOS[tipo]).json()["tabelas"] for _ in range(2))

    assert [t["versao"] for t in antes] == [t["versao"] for t in depois]


@pytest.mark.django_db
def test_a_versao_muda_quando_uma_linha_sai_e_outra_entra(massa: Massa) -> None:
    """Uma dívida é paga e outra de mesmo valor vence: nem o total de linhas nem o resumo mudam."""
    antes = _ver(massa.estornador, "INADIMPLENCIA").json()
    massa.pagar(massa.atrasada, validada_em=local(2026, 11, 20, 9))
    massa._cobranca_antiga("50.00", date(2026, 10, 3), massa.devedor)
    massa.rodar_rotina_do_financeiro(local(2026, 11, 20, 9))
    depois = _ver(massa.estornador, "INADIMPLENCIA").json()

    tabela_antes, tabela_depois = antes["tabelas"][0], depois["tabelas"][0]
    assert depois["resumo"] == antes["resumo"]
    assert tabela_depois["total_de_linhas"] == tabela_antes["total_de_linhas"]
    assert tabela_depois["linhas"] != tabela_antes["linhas"]
    assert tabela_depois["versao"] != tabela_antes["versao"]


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("tipo", "consulta"),
    [("EXTRATO", OUT), ("INADIMPLENCIA", {}), ("PRESTACAO_DE_CONTAS", {"mes": "2026-11"})],
)
def test_mais_pessoas_nao_sao_mais_consultas(massa: Massa, tipo: str, consulta: dict[str, str]) -> None:
    def consultas() -> int:
        with CaptureQueriesContext(connection) as feitas:
            assert _ver(massa.estornador, tipo, **consulta).status_code == 200
        return len(feitas)

    antes = consultas()
    for n in range(3):
        massa.devedor = massa.solicitante = diretor_com_cargo(f"outro{n}.tela")
        massa._c_sol = cliente(massa.solicitante)
        massa.cobranca_paga("5.00", validada_em=local(2026, 10, 12))
        massa.saida_liquidada("6.00", liquidada_em=local(2026, 10, 13))
        massa._cobranca_antiga("9.00", date(2026, 10, 1), massa.devedor)
    massa.rodar_rotina_do_financeiro(local(2026, 11, 5, 6))

    assert consultas() == antes


# Só leitura ------------------------------------------------------------------------------------------------


@pytest.mark.django_db
def test_ver_na_tela_nao_deixa_nada_gravado_e_nao_conta_no_limite(gestor: Usuario) -> None:
    with (
        mock.patch.object(auditoria, "registrar") as registrar,
        mock.patch.object(default_storage, "save") as gravar,
    ):
        for _ in range(5):
            resposta = _ver(gestor, "EXTRATO", mes="2026-01")
            assert resposta.status_code == 200
    registrar.assert_not_called()
    gravar.assert_not_called()
    assert not PedidoDeRelatorio.objects.exists()
    assert "no-store" in resposta["Cache-Control"]


@pytest.mark.django_db(transaction=True)
def test_os_numeros_sao_do_mesmo_instante_e_a_leitura_nao_grava() -> None:
    with leitura.do_mesmo_instante(), connection.cursor() as cursor:
        cursor.execute("SHOW transaction_isolation")
        assert cursor.fetchone() == ("repeatable read",)
        cursor.execute("SHOW transaction_read_only")
        assert cursor.fetchone() == ("on",)


@pytest.mark.django_db
def test_so_get(gestor: Usuario) -> None:
    assert cliente(gestor).post(ROTA, {}).status_code == 405
