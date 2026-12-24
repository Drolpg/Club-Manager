import type { TomDeSelo } from './ui'

const CODIGOS: Record<Exclude<TomDeSelo, 'neutro'>, readonly string[]> = {
  ok: [
    'APROVADA',
    'APROVADO',
    'ATIVO',
    'LIQUIDADA',
    'PAGA',
    'PRONTO',
    'PUBLICADO',
    'REALIZADO',
    'VALIDADA',
    'VALIDADO',
  ],
  aviso: [
    'CONTESTADA',
    'EM_ANALISE',
    'EM_APROVACAO',
    'EM_CONFERENCIA',
    'EM_VALIDACAO',
    'EXPIRADO',
    'RECURSO_ENVIADO',
  ],
  erro: [
    'ATRASADA',
    'CANCELADA',
    'CANCELADO',
    'ESTORNADA',
    'ESTORNADO',
    'FALHOU',
    'RECUSADA',
    'RECUSADO',
    'REJEITADA',
    'REJEITADO',
    'RETIRADA',
    'REVOGADO',
  ],
  marca: ['AGUARDANDO_ENVIO', 'GERANDO', 'NA_FILA', 'USADO'],
}

const TOM = new Map(
  Object.entries(CODIGOS).flatMap(([tom, codigos]) => codigos.map((codigo) => [codigo, tom as TomDeSelo])),
)

/**
 * A cor do selo de uma situação, a mesma em todas as telas. Fica neutra a que não pede nada de
 * ninguém: em aberto dentro do prazo, ou encerrada sem valor.
 */
export function tomDaSituacao(codigo: string): TomDeSelo {
  return TOM.get(codigo) ?? 'neutro'
}

/** O filtro de situação pedido na URL, só se for um código que a tela oferece. */
export function situacaoDaUrl(
  parametros: URLSearchParams,
  conhecidas: Record<string, string>,
): { situacao?: string } {
  const situacao = parametros.get('situacao')
  return situacao && Object.hasOwn(conhecidas, situacao) ? { situacao } : {}
}
