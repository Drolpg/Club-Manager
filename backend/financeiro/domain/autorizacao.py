"""Regras puras de autorização sobre cobranças, entradas, saídas e sigilo de comprovantes."""

import uuid
from dataclasses import dataclass
from enum import StrEnum

from financeiro.domain.transicoes import (
    ComandoCobranca,
    ComandoEntrada,
    ComandoSaida,
    SituacaoCobranca,
    SituacaoEntrada,
    SituacaoSaida,
    SituacaoSuspensao,
    transicao_cobranca_permitida,
    transicao_entrada_permitida,
    transicao_saida_permitida,
)

PERM_COBRANCAS_CRIAR = "cobrancas.criar"
PERM_PAGAMENTOS_VALIDAR = "pagamentos.validar"
PERM_ENTRADAS_REGISTRAR = "entradas.registrar"
PERM_ENTRADAS_VALIDAR = "entradas.validar"
PERM_COBRANCAS_CANCELAR = "cobrancas.cancelar"
PERM_COBRANCAS_ISENTAR = "cobrancas.isentar"
PERM_QUESTIONAMENTOS_DECIDIR = "questionamentos.decidir"
PERM_DIVIDAS_DECIDIR = "dividas.decidir"
PERM_COBRANCAS_SUSPENDER = "cobrancas.suspender"
PERM_GASTOS_APROVAR = "gastos.aprovar"
PERM_SAIDAS_ENVIAR = "saidas.enviar"
PERM_SAIDAS_LIQUIDAR = "saidas.liquidar"
PERM_FINANCEIRO_ESTORNAR = "financeiro.estornar"

ACAO_VER_COBRANCAS = "ver_cobrancas"
ACAO_CRIAR_COBRANCA = "criar_cobranca"
ACAO_CRIAR_COBRANCAS_EM_LOTE = "criar_cobrancas_em_lote"
ACAO_VER_ENTRADAS = "ver_entradas"
ACAO_REGISTRAR_ENTRADA = "registrar_entrada"
ACAO_VER_RECORRENCIAS = "ver_recorrencias"
ACAO_CRIAR_RECORRENCIA = "criar_recorrencia"
ACAO_VER_SUSPENSOES = "ver_suspensoes"
ACAO_CRIAR_SUSPENSAO = "criar_suspensao"
ACAO_VER_SAIDAS = "ver_saidas"
ACAO_VER_LANCAMENTOS = "ver_lancamentos"
ACAO_PEDIR_GASTO = "pedir_gasto"
ACAO_GERENCIAR_CATEGORIAS = "gerenciar_categorias"
ACAO_GERENCIAR_CHAVES_PIX = "gerenciar_chaves_pix"


class FinalidadePessoa(StrEnum):
    DEVEDOR = "devedor"
    RECEBEDOR = "recebedor"
    SUSPENSAO = "suspensao"


def acoes_gerais_financeiro(
    *, ator_admin: bool, ator_le_gestao: bool, permissoes_ator: frozenset[str]
) -> tuple[str, ...]:
    """O que o ator pode ver ou iniciar no financeiro agora (ADR-026)."""
    acoes: list[str] = []
    leitura = ator_admin or ator_le_gestao
    pode_criar_cob = ator_admin or (ator_le_gestao and PERM_COBRANCAS_CRIAR in permissoes_ator)
    pode_registrar_ent = ator_admin or (ator_le_gestao and PERM_ENTRADAS_REGISTRAR in permissoes_ator)
    pode_suspender = ator_admin or (ator_le_gestao and PERM_COBRANCAS_SUSPENDER in permissoes_ator)
    if leitura:
        acoes.append(ACAO_VER_COBRANCAS)
    if pode_criar_cob:
        acoes.append(ACAO_CRIAR_COBRANCA)
        acoes.append(ACAO_CRIAR_COBRANCAS_EM_LOTE)
    if leitura:
        acoes.append(ACAO_VER_ENTRADAS)
    if pode_registrar_ent:
        acoes.append(ACAO_REGISTRAR_ENTRADA)
    if leitura:
        acoes.append(ACAO_VER_RECORRENCIAS)
    if pode_criar_cob:
        acoes.append(ACAO_CRIAR_RECORRENCIA)
    if leitura:
        acoes.append(ACAO_VER_SUSPENSOES)
    if pode_suspender:
        acoes.append(ACAO_CRIAR_SUSPENSAO)
    if leitura:
        acoes.append(ACAO_VER_SAIDAS)
        acoes.append(ACAO_VER_LANCAMENTOS)
        # A mesma leitura de gestão da rota de gastos: o tipo de gasto não exige permissão de enviar.
        acoes.append(ACAO_PEDIR_GASTO)
    if ator_admin:
        acoes.append(ACAO_GERENCIAR_CATEGORIAS)
        acoes.append(ACAO_GERENCIAR_CHAVES_PIX)
    return tuple(acoes)


def pode_escolher_pessoas(
    finalidade: FinalidadePessoa,
    *,
    ator_admin: bool,
    ator_le_gestao: bool,
    permissoes_ator: frozenset[str],
    tem_cobranca_propria_pagavel: bool,
) -> bool:
    """Se o ator pode receber a lista de pessoas para a finalidade pedida (RNF-12, RNF-16)."""
    if finalidade == FinalidadePessoa.DEVEDOR:
        return ator_admin or (ator_le_gestao and PERM_COBRANCAS_CRIAR in permissoes_ator)
    if finalidade == FinalidadePessoa.SUSPENSAO:
        return ator_admin or (ator_le_gestao and PERM_COBRANCAS_SUSPENDER in permissoes_ator)
    return tem_cobranca_propria_pagavel


def acoes_categoria_disponiveis(*, ativa: bool, ator_admin: bool) -> list[str]:
    """Ações disponíveis sobre uma categoria financeira conforme o estado e o ator (RF-169, RN-005)."""
    if not ator_admin:
        return []
    return ["renomear", "desativar"] if ativa else ["renomear", "reativar"]


def acoes_chave_pix_disponiveis(*, ativa: bool, padrao: bool, ator_admin: bool) -> list[str]:
    """Ações disponíveis sobre uma chave Pix conforme estado, padrão e ator (RF-169, RN-005)."""
    if not ator_admin:
        return []
    if not ativa:
        return ["editar", "reativar"]
    if padrao:
        return ["editar", "desativar"]
    return ["editar", "marcar_padrao", "desativar"]


def acoes_recorrencia_disponiveis(
    *,
    ativa: bool,
    ator_admin: bool,
    ator_le_gestao: bool,
    permissoes_ator: frozenset[str],
) -> list[str]:
    """Ações disponíveis no item de recorrência para o ator (ADR-026, RF-164)."""
    if ativa and (ator_admin or (ator_le_gestao and PERM_COBRANCAS_CRIAR in permissoes_ator)):
        return ["editar", "desativar"]
    return []


def acoes_suspensao_disponiveis(
    *,
    situacao: str,
    ator_admin: bool,
    ator_le_gestao: bool,
    permissoes_ator: frozenset[str],
) -> list[str]:
    """Ações disponíveis no item de suspensão para o ator (ADR-026, RF-164)."""
    if situacao == SituacaoSuspensao.VIGENTE and (
        ator_admin or (ator_le_gestao and PERM_COBRANCAS_SUSPENDER in permissoes_ator)
    ):
        return ["encerrar"]
    return []


@dataclass(frozen=True)
class DecisaoAutorizacao:
    pode: bool
    codigo_erro: str | None = None
    http_status: int = 403
    mensagem: str = ""


_OK = DecisaoAutorizacao(pode=True)


def _negado(codigo: str, mensagem: str) -> DecisaoAutorizacao:
    return DecisaoAutorizacao(pode=False, codigo_erro=codigo, http_status=403, mensagem=mensagem)


_SOLICITANTE_NAO_CONFERE = _negado(
    "SOLICITANTE_NAO_LIQUIDA", "Quem pediu o gasto não pode conferir nem liquidar a própria saída."
)
_SOLICITANTE_NAO_ESTORNA = _negado(
    "SOLICITANTE_NAO_ESTORNA", "Quem pediu o gasto não pode estornar a própria saída."
)


@dataclass(frozen=True)
class FatosCobranca:
    ator_id: uuid.UUID
    ator_admin: bool
    ator_le_gestao: bool
    permissoes_ator: frozenset[str]
    devedor_id: uuid.UUID
    situacao: SituacaoCobranca
    tem_questionamento_aberto: bool
    tem_convocacao_aberta: bool


_COMANDOS_EXCLUSIVOS_DEVEDOR = frozenset(
    {
        ComandoCobranca.REGISTRAR_PAGAMENTO,
        ComandoCobranca.QUESTIONAR,
        ComandoCobranca.JUSTIFICAR_DIVIDA,
    }
)

_PERMISSAO_DO_COMANDO: dict[ComandoCobranca, str] = {
    ComandoCobranca.VALIDAR_PAGAMENTO: PERM_PAGAMENTOS_VALIDAR,
    ComandoCobranca.REJEITAR_PAGAMENTO: PERM_PAGAMENTOS_VALIDAR,
    ComandoCobranca.DECIDIR_QUESTIONAMENTO: PERM_QUESTIONAMENTOS_DECIDIR,
    ComandoCobranca.ISENTAR: PERM_COBRANCAS_ISENTAR,
    ComandoCobranca.CANCELAR: PERM_COBRANCAS_CANCELAR,
    ComandoCobranca.PERDOAR: PERM_DIVIDAS_DECIDIR,
    ComandoCobranca.RENEGOCIAR: PERM_DIVIDAS_DECIDIR,
    ComandoCobranca.MANTER_DIVIDA: PERM_DIVIDAS_DECIDIR,
    ComandoCobranca.ESTORNAR: PERM_FINANCEIRO_ESTORNAR,
}

_ORDEM_ACOES_COBRANCA: tuple[ComandoCobranca, ...] = (
    ComandoCobranca.REGISTRAR_PAGAMENTO,
    ComandoCobranca.VALIDAR_PAGAMENTO,
    ComandoCobranca.REJEITAR_PAGAMENTO,
    ComandoCobranca.QUESTIONAR,
    ComandoCobranca.DECIDIR_QUESTIONAMENTO,
    ComandoCobranca.ISENTAR,
    ComandoCobranca.CANCELAR,
    ComandoCobranca.JUSTIFICAR_DIVIDA,
    ComandoCobranca.PERDOAR,
    ComandoCobranca.RENEGOCIAR,
    ComandoCobranca.MANTER_DIVIDA,
    ComandoCobranca.ESTORNAR,
)


def avaliar_cobranca(comando: ComandoCobranca, fatos: FatosCobranca) -> DecisaoAutorizacao:
    """Decide se o ator tem direito ao comando sobre a cobrança (independente da situação)."""
    eh_devedor = fatos.ator_id == fatos.devedor_id

    if comando in _COMANDOS_EXCLUSIVOS_DEVEDOR:
        if eh_devedor:
            return _OK
        return _negado("SO_O_DEVEDOR", "Apenas o devedor da cobrança pode executar esta ação.")

    permissao = _PERMISSAO_DO_COMANDO.get(comando)
    if permissao is None:
        return _negado("PERMISSION_DENIED", "Este comando não está disponível para usuários.")

    if eh_devedor:
        if comando in (ComandoCobranca.VALIDAR_PAGAMENTO, ComandoCobranca.REJEITAR_PAGAMENTO):
            return _negado("DEVEDOR_NAO_VALIDA", "O devedor não pode validar o próprio pagamento.")
        return _negado("DEVEDOR_NAO_DECIDE", "O devedor não pode decidir a própria cobrança.")

    if fatos.ator_admin or (fatos.ator_le_gestao and permissao in fatos.permissoes_ator):
        return _OK
    return _negado("PERMISSION_DENIED", "Você não tem permissão para esta ação.")


def acoes_cobranca_disponiveis(fatos: FatosCobranca) -> list[str]:
    """Lista os comandos habilitados para o ator neste estado (alimenta `acoes` e a paridade)."""
    acoes: list[str] = []
    for comando in _ORDEM_ACOES_COBRANCA:
        if not transicao_cobranca_permitida(fatos.situacao, comando):
            continue
        if comando == ComandoCobranca.QUESTIONAR and fatos.tem_questionamento_aberto:
            continue
        if comando == ComandoCobranca.DECIDIR_QUESTIONAMENTO and not fatos.tem_questionamento_aberto:
            continue
        if (
            comando in (ComandoCobranca.JUSTIFICAR_DIVIDA, ComandoCobranca.MANTER_DIVIDA)
            and not fatos.tem_convocacao_aberta
        ):
            continue
        if avaliar_cobranca(comando, fatos).pode:
            acoes.append(comando.value)
    return acoes


@dataclass(frozen=True)
class FatosEntrada:
    ator_id: uuid.UUID
    ator_admin: bool
    tem_permissao_validar: bool
    registrada_por_id: uuid.UUID
    situacao: SituacaoEntrada
    tem_permissao_estornar: bool = False
    ator_le_gestao: bool = True
    saida_liquidada: bool = False
    solicitante_da_saida_id: uuid.UUID | None = None
    """Na devolução de sobra, quem pediu o gasto, que nem sempre é quem a registrou."""


def avaliar_entrada(comando: ComandoEntrada, fatos: FatosEntrada) -> DecisaoAutorizacao:
    """Avalia se o ator pode validar, rejeitar ou estornar a entrada (INV-ENT-05)."""
    if comando == ComandoEntrada.ESTORNAR:
        if fatos.ator_id == fatos.registrada_por_id:
            return _negado("REGISTRADOR_NAO_ESTORNA", "Quem registrou a entrada não pode estorná-la.")
        if fatos.ator_id == fatos.solicitante_da_saida_id:
            return _SOLICITANTE_NAO_ESTORNA
        if fatos.ator_admin or (fatos.ator_le_gestao and fatos.tem_permissao_estornar):
            return _OK
        return _negado("PERMISSION_DENIED", "Você não tem permissão para estornar lançamentos.")
    if fatos.ator_id == fatos.registrada_por_id:
        return _negado("REGISTRADOR_NAO_VALIDA", "Quem registrou a entrada não pode validá-la.")
    if fatos.ator_id == fatos.solicitante_da_saida_id:
        return _SOLICITANTE_NAO_CONFERE
    if fatos.ator_admin or fatos.tem_permissao_validar:
        return _OK
    return _negado("PERMISSION_DENIED", "Você não tem permissão para validar entradas.")


def acoes_entrada_disponiveis(fatos: FatosEntrada) -> list[str]:
    """Lista as ações de entrada disponíveis no detalhe."""
    acoes: list[str] = []
    for comando in (ComandoEntrada.VALIDAR, ComandoEntrada.REJEITAR, ComandoEntrada.ESTORNAR):
        if comando == ComandoEntrada.ESTORNAR and fatos.saida_liquidada:
            continue
        if transicao_entrada_permitida(fatos.situacao, comando) and avaliar_entrada(comando, fatos).pode:
            acoes.append(comando.value)
    return acoes


@dataclass(frozen=True)
class FatosSaida:
    ator_id: uuid.UUID
    ator_admin: bool
    ator_le_gestao: bool
    permissoes_ator: frozenset[str]
    solicitante_id: uuid.UUID
    situacao: SituacaoSaida
    tem_complemento_aprovado_para_enviar: bool = False
    tem_complemento_em_andamento: bool = False
    tem_excesso_para_complemento: bool = False
    tem_devolucao_em_validacao: bool = False
    tem_saldo_para_devolver: bool = True
    diferenca_pendente_acerto: bool = False
    tem_valor_para_estornar: bool = True
    solicitante_ativo: bool = True
    prestou_id: uuid.UUID | None = None
    """Quem registrou a prestação vigente: o solicitante ou, se ele foi desativado, quem a fez por ele."""


_COMANDOS_EXCLUSIVOS_SOLICITANTE_SAIDA = frozenset(
    {
        ComandoSaida.PRESTAR_CONTAS,
        ComandoSaida.DEVOLVER_SOBRA,
        ComandoSaida.PEDIR_COMPLEMENTO,
    }
)

_COMANDOS_PELO_SOLICITANTE_INATIVO = frozenset({ComandoSaida.PRESTAR_CONTAS, ComandoSaida.DEVOLVER_SOBRA})
"""O que outra pessoa faz por quem saiu com o recurso na mão. O complemento não: seria pedir em nome dele."""

_PERMISSAO_DO_COMANDO_SAIDA: dict[ComandoSaida, str] = {
    ComandoSaida.ENVIAR_RECURSO: PERM_SAIDAS_ENVIAR,
    ComandoSaida.DEVOLVER_PRESTACAO: PERM_SAIDAS_LIQUIDAR,
    ComandoSaida.LIQUIDAR: PERM_SAIDAS_LIQUIDAR,
    ComandoSaida.ESTORNAR: PERM_FINANCEIRO_ESTORNAR,
}

_ORDEM_ACOES_SAIDA: tuple[ComandoSaida, ...] = (
    ComandoSaida.ENVIAR_RECURSO,
    ComandoSaida.PRESTAR_CONTAS,
    ComandoSaida.DEVOLVER_PRESTACAO,
    ComandoSaida.DEVOLVER_SOBRA,
    ComandoSaida.PEDIR_COMPLEMENTO,
    ComandoSaida.LIQUIDAR,
    ComandoSaida.ESTORNAR,
)


def _tem_permissao_saida(permissao: str, fatos: FatosSaida) -> bool:
    return fatos.ator_admin or (fatos.ator_le_gestao and permissao in fatos.permissoes_ator)


def avaliar_saida(comando: ComandoSaida, fatos: FatosSaida) -> DecisaoAutorizacao:
    """Decide se o ator tem direito ao comando sobre a saída (INV-SAI-06, P7)."""
    eh_solicitante = fatos.ator_id == fatos.solicitante_id

    if comando in _COMANDOS_EXCLUSIVOS_SOLICITANTE_SAIDA:
        if eh_solicitante:
            return _OK
        pelo_inativo = comando in _COMANDOS_PELO_SOLICITANTE_INATIVO and not fatos.solicitante_ativo
        if pelo_inativo and _tem_permissao_saida(PERM_SAIDAS_LIQUIDAR, fatos):
            return _OK
        return _negado(
            "SO_O_SOLICITANTE",
            "Apenas quem pediu o gasto pode executar esta ação.",
        )

    permissao = _PERMISSAO_DO_COMANDO_SAIDA.get(comando)
    if permissao is None:
        return _negado("PERMISSION_DENIED", "Este comando não está disponível diretamente.")

    if comando in (ComandoSaida.LIQUIDAR, ComandoSaida.DEVOLVER_PRESTACAO):
        if eh_solicitante:
            return _SOLICITANTE_NAO_CONFERE
        if fatos.ator_id == fatos.prestou_id:
            return _negado(
                "QUEM_PRESTOU_NAO_LIQUIDA",
                "Quem prestou as contas não pode conferi-las nem liquidar a saída.",
            )
    if comando == ComandoSaida.ESTORNAR and eh_solicitante:
        return _SOLICITANTE_NAO_ESTORNA

    if _tem_permissao_saida(permissao, fatos):
        return _OK
    return _negado("PERMISSION_DENIED", "Você não tem permissão para esta ação.")


def _acao_saida_habilitada_no_estado(comando: ComandoSaida, fatos: FatosSaida) -> bool:
    if comando == ComandoSaida.ENVIAR_RECURSO:
        if fatos.situacao == SituacaoSaida.AGUARDANDO_ENVIO:
            return True
        return fatos.tem_complemento_aprovado_para_enviar
    if comando == ComandoSaida.DEVOLVER_SOBRA:
        return fatos.tem_saldo_para_devolver
    if comando == ComandoSaida.PEDIR_COMPLEMENTO:
        return fatos.tem_excesso_para_complemento and not (
            fatos.tem_complemento_em_andamento or fatos.tem_complemento_aprovado_para_enviar
        )
    if comando == ComandoSaida.LIQUIDAR:
        return not (
            fatos.tem_devolucao_em_validacao
            or fatos.tem_complemento_em_andamento
            or fatos.tem_complemento_aprovado_para_enviar
            or fatos.diferenca_pendente_acerto
        )
    if comando == ComandoSaida.ESTORNAR:
        return fatos.tem_valor_para_estornar
    return True


def acoes_saida_disponiveis(fatos: FatosSaida) -> list[str]:
    """Lista os comandos disponíveis para o ator na situação atual da saída."""
    acoes: list[str] = []
    for comando in _ORDEM_ACOES_SAIDA:
        if not transicao_saida_permitida(fatos.situacao, comando):
            continue
        if not _acao_saida_habilitada_no_estado(comando, fatos):
            continue
        if avaliar_saida(comando, fatos).pode:
            acoes.append(comando.value)
    return acoes


def pode_ver_comprovante_cobranca(
    *,
    ator_id: uuid.UUID,
    ator_admin: bool,
    tem_permissao_validar: bool,
    devedor_id: uuid.UUID,
) -> bool:
    """Regra 19 / CA-18: só devedor, quem valida pagamentos e admin abrem comprovantes."""
    return ator_admin or tem_permissao_validar or ator_id == devedor_id


def pode_ver_comprovante_entrada(
    *,
    ator_id: uuid.UUID,
    ator_admin: bool,
    tem_permissao_validar: bool,
    registrada_por_id: uuid.UUID,
) -> bool:
    """Comprovante da entrada fica visível para registrador, validador e admin."""
    return ator_admin or tem_permissao_validar or ator_id == registrada_por_id


def pode_ver_anexos_saida(*, ator_le_gestao: bool, ator_admin: bool) -> bool:
    """P6 / CA-30: cotações e comprovantes de envio/prestação são visíveis a quem lê gestão."""
    return ator_admin or ator_le_gestao
