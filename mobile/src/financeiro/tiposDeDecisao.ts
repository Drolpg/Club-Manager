// Tipos de decisão do módulo financeiro enviados na consulta de motivos (RN-011).
// Não são códigos de permissão; o app não decide permissão (RNF-16).
export const TIPOS_DE_DECISAO_DA_COBRANCA = {
  validar_pagamento: 'financeiro.pagamento_validar',
  rejeitar_pagamento: 'financeiro.pagamento_rejeitar',
  cancelar: 'financeiro.cobranca_cancelar',
  decidir_questionamento: 'financeiro.questionamento_decidir',
  perdoar: 'financeiro.divida_decidir',
  renegociar: 'financeiro.divida_decidir',
  manter_divida: 'financeiro.divida_decidir',
  estornar: 'financeiro.estornar',
} as const

// Validar e rejeitar entrada sem devedor têm tipos próprios; o estorno usa o mesmo tipo das cobranças.
export const TIPOS_DE_DECISAO_DA_ENTRADA = {
  validar: 'financeiro.entrada_validar',
  rejeitar: 'financeiro.entrada_rejeitar',
  estornar: 'financeiro.estornar',
} as const

// Devolver a prestação de contas tem tipo próprio; o estorno da saída usa o mesmo tipo das cobranças.
export const TIPOS_DE_DECISAO_DA_SAIDA = {
  devolver_prestacao: 'financeiro.prestacao_devolver',
  estornar: 'financeiro.estornar',
} as const
