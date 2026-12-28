"""Os códigos de erro de `aplicativo`. São contrato com os clientes (docs/sdd/01-spec.md)."""

from kernel.errors import BusinessError

_MENSAGENS = {
    "PERMISSION_DENIED": (403, "Só o administrador publica e retira versões do aplicativo."),
    "NOT_FOUND": (404, "Esta versão não está mais disponível."),
    "APLICATIVO_INVALIDO": (422, "Este arquivo não é o aplicativo do clube."),
    "ASSINATURA_DO_APLICATIVO_INVALIDA": (
        422,
        "A assinatura deste arquivo não confere. Use o arquivo que o comando de geração deixou pronto.",
    ),
    "APLICATIVO_DE_OUTRO_ENDERECO": (422, "Este arquivo foi gerado para outro endereço."),
    "PUBLICACAO_DO_APLICATIVO_DESLIGADA": (
        422,
        "Falta configurar no servidor a impressão digital da chave.",
    ),
    "VERSAO_DO_APLICATIVO_ANTIGA": (409, "Já existe uma versão com código igual ou maior."),
    "VERSAO_JA_RETIRADA": (409, "Esta versão já foi retirada."),
}


def erro(codigo: str, mensagem: str | None = None) -> BusinessError:
    status, padrao = _MENSAGENS[codigo]
    return BusinessError(codigo, mensagem or padrao, status=status)


def invalido(campo: str, mensagem: str) -> BusinessError:
    return BusinessError(
        "VALIDATION_ERROR", "Os dados enviados são inválidos.", status=400, details={campo: [mensagem]}
    )
