"""A lista do que fica quando o teste do clube termina acompanha os modelos (infra/servidor/recomeco.txt).

O roteiro do servidor também para se encontrar uma tabela sem destino. Aqui a falta aparece no pull request
que a criou, e não no dia de recomeçar.
"""

from collections import Counter
from pathlib import Path

from django.apps import apps
from django.db import models

RAIZ = Path(__file__).resolve().parents[2]

# O Django a cria sozinho; ela não tem modelo registrado.
SEM_MODELO = {"django_migrations"}

# Campos com nome de arquivo que guardam outra coisa.
CHAVES_QUE_NAO_SAO_ARQUIVO = {
    "financeiro_chavepix.chave",
    "financeiro_cobranca.pix_chave",
    "kernel_chavedeidempotencia.chave",
    "notificacoes_notificacao.chave",
}


def _linhas() -> list[list[str]]:
    texto = (RAIZ / "infra/servidor/recomeco.txt").read_text(encoding="utf-8")
    return [linha.split() for linha in texto.splitlines() if linha.strip() and not linha.startswith("#")]


def _destinos(tipo: str) -> dict[str, str]:
    return {linha[2]: linha[1] for linha in _linhas() if linha[0] == tipo}


def _modelos() -> list[type[models.Model]]:
    return [m for m in apps.get_models(include_auto_created=True) if m._meta.managed]


def test_toda_linha_tem_a_forma_esperada_e_nenhuma_se_repete() -> None:
    linhas = _linhas()

    assert {(linha[0], linha[1]) for linha in linhas} <= {
        ("tabela", "fica"),
        ("tabela", "sai"),
        ("tabela", "parte"),
        ("auditoria", "fica"),
        ("auditoria", "sai"),
        ("auditoria", "parte"),
        ("anexo", "coluna"),
    }
    assert all(len(linha) == 3 for linha in linhas)
    assert [item for item, vezes in Counter((li[0], li[2]) for li in linhas).items() if vezes > 1] == []


def test_toda_tabela_tem_destino() -> None:
    tabelas = {m._meta.db_table for m in _modelos()} | SEM_MODELO

    assert set(_destinos("tabela")) == tabelas


def test_tabela_que_fica_nao_aponta_para_uma_que_sai() -> None:
    destinos = _destinos("tabela")
    presas = [
        f"{modelo._meta.db_table}.{campo.column}"
        for modelo in _modelos()
        for campo in modelo._meta.local_fields
        if isinstance(campo, models.ForeignKey)
        and destinos[modelo._meta.db_table] != "sai"
        and destinos[campo.related_model._meta.db_table] == "sai"
    ]

    assert presas == []


def test_toda_coluna_de_arquivo_esta_na_lista() -> None:
    colunas = {
        f"{modelo._meta.db_table}.{campo.column}"
        for modelo in _modelos()
        for campo in modelo._meta.local_fields
        if isinstance(campo, models.FileField) or campo.name == "chave" or campo.name.endswith("_chave")
    }

    assert set(_destinos("anexo")) == colunas - CHAVES_QUE_NAO_SAO_ARQUIVO
