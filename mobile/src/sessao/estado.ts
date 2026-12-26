// Estado da sessão no aparelho (não o da API). Toda troca passa por aqui, testada pela tabela inteira.
export type EstadoDaSessao = 'INICIANDO' | 'CONFERINDO' | 'DENTRO' | 'FORA' | 'SEM_CONEXAO'

export type EventoDaSessao =
  | 'SEM_TOKEN'
  | 'COM_TOKEN'
  | 'CONFIRMADA'
  | 'NAO_AUTENTICADO'
  | 'SEM_REDE'
  | 'TENTAR_DE_NOVO'
  | 'ENTROU'
  | 'SAIU'

const TRANSICOES: Record<EstadoDaSessao, Partial<Record<EventoDaSessao, EstadoDaSessao>>> = {
  INICIANDO: { SEM_TOKEN: 'FORA', COM_TOKEN: 'CONFERINDO' },
  CONFERINDO: { CONFIRMADA: 'DENTRO', NAO_AUTENTICADO: 'FORA', SEM_REDE: 'SEM_CONEXAO' },
  SEM_CONEXAO: { TENTAR_DE_NOVO: 'CONFERINDO' },
  FORA: { ENTROU: 'DENTRO' },
  // Sem rede dentro do app, nada é apagado: a faixa aparece e o que já foi carregado continua.
  DENTRO: { SAIU: 'FORA', NAO_AUTENTICADO: 'FORA', SEM_REDE: 'DENTRO', CONFIRMADA: 'DENTRO' },
}

export function proximo(estado: EstadoDaSessao, evento: EventoDaSessao): EstadoDaSessao {
  return TRANSICOES[estado][evento] ?? estado
}
