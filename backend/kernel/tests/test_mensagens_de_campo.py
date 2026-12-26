"""As recusas padrão de campo chegam em frase para quem usa, com o mesmo código e a mesma forma."""

from typing import Any

import pytest
from rest_framework import serializers
from rest_framework.exceptions import ValidationError

from kernel.errors import exception_handler

ESCOLHA = {"message": "Escolha uma opção da lista.", "code": "invalid"}
DATA = {"message": "Informe uma data válida.", "code": "invalid"}
DATA_E_HORA = {"message": "Informe uma data e uma hora válidas.", "code": "invalid"}
HORA = {"message": "Informe uma hora válida.", "code": "invalid"}
EM_BRANCO = {"message": "Preencha este campo.", "code": "blank"}


class _Item(serializers.Serializer[Any]):
    descricao = serializers.CharField()


class _Pedido(serializers.Serializer[Any]):
    categoria_id = serializers.UUIDField(required=False)
    dia = serializers.DateField(required=False)
    inicio = serializers.DateTimeField(required=False)
    hora = serializers.TimeField(required=False)
    titulo = serializers.CharField(required=False)
    ids = serializers.ListField(child=serializers.UUIDField(), required=False)
    itens = _Item(many=True, required=False)


def _detalhes(erro: ValidationError) -> Any:
    resposta = exception_handler(erro, {})
    assert resposta.status_code == 400
    assert resposta.data["error"]["code"] == "VALIDATION_ERROR"
    assert resposta.data["error"]["message"] == "Os dados enviados são inválidos."
    return resposta.data["error"]["details"]


def _recusa(**dados: Any) -> Any:
    with pytest.raises(ValidationError) as recusa:
        _Pedido(data=dados).is_valid(raise_exception=True)
    return _detalhes(recusa.value)


@pytest.mark.parametrize(
    ("campo", "valor", "esperado"),
    [
        ("categoria_id", "", ESCOLHA),
        ("categoria_id", "abc", ESCOLHA),
        ("dia", "", DATA),
        ("dia", "31/12/2026", DATA),
        ("inicio", "", DATA_E_HORA),
        ("inicio", "amanhã", DATA_E_HORA),
        ("hora", "", HORA),
        ("titulo", "  ", EM_BRANCO),
    ],
)
def test_a_recusa_padrao_vira_frase_sem_mudar_o_codigo(
    campo: str, valor: str, esperado: dict[str, str]
) -> None:
    assert _recusa(**{campo: valor}) == {campo: [esperado]}


def test_vale_dentro_de_listas_e_de_itens_na_mesma_forma() -> None:
    detalhes = _recusa(ids=["abc"], itens=[{"descricao": "Bola"}, {"descricao": ""}])

    assert detalhes == {"ids": {0: [ESCOLHA]}, "itens": {1: {"descricao": [EM_BRANCO]}}}


def test_a_mensagem_escrita_pelo_sistema_nao_muda() -> None:
    """Ela tem o mesmo código `invalid` das recusas padrão: o que decide é o texto."""
    erro = ValidationError({"Idempotency-Key": ["Envie um UUID válido."], "dia": ["A data já passou."]})

    assert _detalhes(erro) == {
        "Idempotency-Key": [{"message": "Envie um UUID válido.", "code": "invalid"}],
        "dia": [{"message": "A data já passou.", "code": "invalid"}],
    }


def test_as_outras_recusas_padrao_ficam_como_estavam() -> None:
    class _Obrigatorio(serializers.Serializer[Any]):
        nome = serializers.CharField(max_length=3)

    recusas = []
    for dados in ({}, {"nome": "abcd"}):
        with pytest.raises(ValidationError) as recusa:
            _Obrigatorio(data=dados).is_valid(raise_exception=True)
        recusas.append(_detalhes(recusa.value)["nome"][0])

    assert recusas == [
        {"message": "Este campo é obrigatório.", "code": "required"},
        {"message": "Certifique-se de que este campo não tenha mais de 3 caracteres.", "code": "max_length"},
    ]


def test_um_campo_que_se_chama_message_nao_confunde_a_troca() -> None:
    erro = ValidationError({"message": ["Texto."], "code": ["Outro."]})

    assert _detalhes(erro) == {
        "message": [{"message": "Texto.", "code": "invalid"}],
        "code": [{"message": "Outro.", "code": "invalid"}],
    }


def test_a_escolha_com_meio_emoji_e_recusada_em_vez_de_quebrar_a_resposta() -> None:
    """O JSON aceita meio emoji escapado, e a recusa repete o que veio: a resposta não podia ser escrita."""

    class _Escolha(serializers.Serializer[Any]):
        forma = serializers.ChoiceField(choices=["PIX"])

    with pytest.raises(ValidationError) as recusa:
        _Escolha(data={"forma": "\ud800"}).is_valid(raise_exception=True)

    [detalhe] = _detalhes(recusa.value)["forma"]
    assert detalhe["code"] == "invalid_choice"
    assert detalhe["message"].encode("utf-8")
