"""Códigos de erro de negócio do módulo financeiro e seus status HTTP."""

from typing import Any

from kernel.errors import BusinessError

_MENSAGENS: dict[str, tuple[int, str]] = {
    "PERMISSION_DENIED": (403, "Você não tem permissão para esta ação."),
    "SO_O_DEVEDOR": (403, "Apenas o devedor da cobrança pode executar esta ação."),
    "DEVEDOR_NAO_VALIDA": (403, "O devedor não pode validar nem rejeitar o próprio pagamento."),
    "DEVEDOR_NAO_DECIDE": (403, "O devedor não pode decidir a própria cobrança ou dívida."),
    "REGISTRADOR_NAO_VALIDA": (403, "Quem registrou a entrada não pode validá-la nem rejeitá-la."),
    "REGISTRADOR_NAO_ESTORNA": (403, "Quem registrou a entrada não pode estorná-la."),
    "NOT_FOUND": (404, "Registro financeiro não encontrado."),
    "CATEGORIA_JA_EXISTE": (
        409,
        "Já existe uma categoria financeira com esse nome nesta natureza. Se inativa, reative-a.",
    ),
    "CHAVE_PIX_JA_CADASTRADA": (
        409,
        "Esta chave Pix já está cadastrada. Para usá-la como padrão, marque-a na lista.",
    ),
    "CHAVE_PIX_PADRAO_ALTERADA": (
        409,
        "Outra chave Pix foi definida como padrão ao mesmo tempo. Atualize a lista e tente de novo.",
    ),
    "CONTA_COM_PENDENCIAS": (
        409,
        "Esta conta tem cobrança ou saída em andamento. Conclua o que falta antes de anonimizar.",
    ),
    "CHAVE_PIX_PADRAO_NAO_CONFIGURADA": (
        422,
        "Nenhuma chave Pix padrão ativa está configurada para o clube.",
    ),
    "VALOR_INVALIDO": (422, "O valor precisa ser maior que zero."),
    "VENCIMENTO_NO_PASSADO": (422, "O vencimento não pode estar no passado."),
    "DATA_FUTURA": (422, "A data não pode estar no futuro."),
    "PARCELAS_INVALIDAS": (422, "Informe ao menos uma parcela válida para a renegociação."),
    "DEVEDOR_INATIVO": (422, "O diretor selecionado precisa estar ativo."),
    "RECEBEDOR_INVALIDO": (422, "O recebedor em mão precisa ser outro usuário ativo."),
    "CATEGORIA_INATIVA": (422, "A categoria financeira selecionada está inativa."),
    "CHAVE_PIX_INATIVA": (422, "A chave Pix selecionada está inativa."),
    "JA_ESTA_ATIVO": (422, "Este cadastro já está ativo."),
    "JA_ESTA_INATIVO": (422, "Este cadastro já está inativo."),
    "SUSPENSAO_JA_ENCERRADA": (422, "Esta suspensão já está encerrada."),
    "NAO_ACEITA_PAGAMENTO": (422, "Esta cobrança não aceita pagamento nesta situação."),
    "NAO_ESTA_EM_VALIDACAO": (422, "Não há pagamento ou entrada aguardando validação."),
    "PAGAMENTO_DESATUALIZADO": (
        409,
        "O pagamento que você conferiu foi trocado por outro. Atualize a página e confira o atual.",
    ),
    "NAO_ACEITA_QUESTIONAMENTO": (422, "Esta cobrança não aceita questionamento nesta situação."),
    "QUESTIONAMENTO_JA_ABERTO": (422, "Esta cobrança já possui um questionamento em aberto."),
    "QUESTIONAMENTO_DESATUALIZADO": (
        409,
        "O questionamento que você leu já foi decidido, e há outro no lugar. Atualize a página e leia-o.",
    ),
    "SEM_QUESTIONAMENTO_ABERTO": (422, "Esta cobrança não possui questionamento em aberto."),
    "NAO_PODE_ISENTAR": (422, "Apenas cobranças abertas ou atrasadas podem ser isentas."),
    "NAO_PODE_CANCELAR": (422, "Apenas cobranças abertas ou atrasadas podem ser canceladas."),
    "NAO_PODE_EDITAR": (422, "Este pedido não pode mais ser editado."),
    "SEM_CONVOCACAO_ABERTA": (422, "Esta cobrança não possui convocação aberta para decisão."),
    "NAO_ESTA_ATRASADA": (422, "Esta ação exige que a cobrança esteja atrasada."),
    "NAO_ESTA_PAGA": (422, "O recibo só fica disponível depois que a cobrança é paga."),
    "COBRANCA_JA_GERADA": (422, "A cobrança desta recorrência já foi gerada para esta competência."),
    "SO_O_SOLICITANTE": (403, "Apenas o solicitante da saída pode executar esta ação."),
    "SOLICITANTE_NAO_LIQUIDA": (
        403,
        "Quem pediu o gasto não pode conferir nem liquidar a própria saída.",
    ),
    "SOLICITANTE_NAO_ESTORNA": (403, "Quem pediu o gasto não pode estornar a própria saída."),
    "QUEM_PRESTOU_NAO_LIQUIDA": (
        403,
        "Quem prestou as contas não pode conferi-las nem liquidar a saída.",
    ),
    "NAO_AGUARDA_ENVIO": (422, "Esta saída não aguarda envio de recurso no momento."),
    "VALOR_ACIMA_DO_APROVADO": (422, "O valor informado ultrapassa o limite aprovado para esta saída."),
    "NAO_AGUARDA_PRESTACAO": (422, "Esta saída não está aguardando prestação de contas."),
    "NAO_ESTA_EM_CONFERENCIA": (422, "Esta ação exige que a saída esteja em conferência."),
    "PRESTACAO_DESATUALIZADA": (
        409,
        "A prestação que você conferiu foi trocada por outra. Atualize a página e confira a atual.",
    ),
    "NAO_ACEITA_DEVOLUCAO": (422, "Esta saída não aceita devolução nesta situação."),
    "DEVOLUCAO_ACIMA_DO_ENVIADO": (422, "A soma das devoluções não pode ultrapassar o total enviado."),
    "COMPLEMENTO_JA_EM_ANDAMENTO": (
        422,
        "Já existe um complemento em andamento, ou aprovado à espera de envio, nesta saída.",
    ),
    "COMPLEMENTO_ACIMA_DA_DIFERENCA": (
        422,
        "O complemento não pode passar da diferença entre o gasto e o enviado.",
    ),
    "NAO_HA_EXCESSO_PARA_COMPLEMENTO": (
        422,
        "Só cabe complemento quando o gasto informado supera o total enviado.",
    ),
    "DEVOLUCAO_PENDENTE": (422, "Há devolução aguardando validação; conclua antes de liquidar."),
    "DIFERENCA_NAO_ACERTADA": (422, "A diferença da prestação ainda não está acertada para liquidação."),
    "NAO_PODE_ESTORNAR": (422, "Este registro não pode ser estornado nesta situação."),
}


def erro(codigo: str, *, details: Any = None, mensagem: str | None = None) -> BusinessError:
    status, padrao = _MENSAGENS[codigo]
    return BusinessError(codigo, mensagem or padrao, status=status, details=details)


def sem_outra_pessoa_para_estornar(codigo: str) -> BusinessError:
    """A mesma recusa, dizendo o que fazer: sem outra pessoa com a permissão, ninguém faria o estorno."""
    _, padrao = _MENSAGENS[codigo]
    return erro(
        codigo,
        mensagem=(
            f"{padrao} Hoje ninguém mais pode estornar: um administrador precisa dar a permissão "
            "“Estornar lançamentos” a outra pessoa."
        ),
    )


def em_uso_por_recorrencias(codigo: str, quantidade: int) -> BusinessError:
    """Desativar a chave Pix ou a categoria de uma recorrência ativa pararia a cobrança dela sem aviso."""
    item, outro = {
        "CHAVE_PIX_EM_USO": ("esta chave Pix", "outra chave"),
        "CATEGORIA_EM_USO": ("esta categoria", "outra categoria"),
    }[codigo]
    if quantidade == 1:
        texto = (
            f"1 recorrência ativa usa {item}. Escolha {outro} nela, ou desative-a, antes de desativar esta."
        )
    else:
        texto = (
            f"{quantidade} recorrências ativas usam {item}. Escolha {outro} em cada uma, ou desative-as, "
            "antes de desativar esta."
        )
    return BusinessError(codigo, texto, status=409, details={"recorrencias": quantidade})


def erro_validacao(campo: str, mensagem: str) -> BusinessError:
    return BusinessError(
        "VALIDATION_ERROR",
        "Os dados enviados são inválidos.",
        status=400,
        details={campo: [mensagem]},
    )
