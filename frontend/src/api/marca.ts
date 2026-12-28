import type { GuardadorDeChave } from './chaveDeEnvio'
import { apiGet, apiPost, apiPostComChave, apiPostFormComChave, apiPut } from './client'

export type TemaDaMarca = 'claro' | 'escuro' | 'neutro'

export type SlotDeIcone =
  | 'inicio'
  | 'aprovacoes'
  | 'financeiro'
  | 'eventos'
  | 'comunicacao'
  | 'relatorios'

export const SLOTS_DE_ICONE: readonly SlotDeIcone[] = [
  'inicio',
  'aprovacoes',
  'financeiro',
  'eventos',
  'comunicacao',
  'relatorios',
]

export type TipoDeAtivo =
  | 'ESCUDO'
  | 'SIMBOLO_SECUNDARIO'
  | 'ICONE_INICIO'
  | 'ICONE_APROVACOES'
  | 'ICONE_FINANCEIRO'
  | 'ICONE_EVENTOS'
  | 'ICONE_COMUNICACAO'
  | 'ICONE_RELATORIOS'

export interface AvisoDeContraste {
  tema: string
  papel: string
  cor_original: string
  cor_ajustada: string
  contraste: number
}

export type TokensDoTema = Record<string, string>

/** O estilo ativo, como a leitura pública o traz. */
export interface EstiloDoClube {
  id: string
  nome: string
  base: 'claro' | 'escuro'
  cor: string
  tokens: TokensDoTema
  marca_no_destaque: string
}

/** A situação com que a cor pode ser confundida: atrasado, a vencer ou pago. */
export type SinalParecido = 'ERRO' | 'AVISO' | 'OK'

export interface EstiloDaGestao extends EstiloDoClube {
  ativo: boolean
  sinal_parecido: SinalParecido | null
}

/** O que o estilo mostraria se fosse salvo. */
export interface PreviaDoEstilo {
  tokens: TokensDoTema
  marca_no_destaque: string
  /** O tom usado nos textos, quando a cor escolhida não daria leitura. */
  cor_ajustada: string | null
  sinal_parecido: SinalParecido | null
}

export type EstiloEntrada = Pick<EstiloDoClube, 'nome' | 'base' | 'cor'>

export interface MarcaConfiguracao {
  nome_do_clube: string
  cor_primaria: string
  cor_secundaria: string
  cor_acento: string
  tema_padrao: TemaDaMarca
  escudo_url: string | null
  simbolo_secundario_url: string | null
  icones: Record<SlotDeIcone, string | null>
  temas: Record<TemaDaMarca, TokensDoTema>
  avisos_contraste: AvisoDeContraste[]
  /** Ausente na API anterior aos estilos: não é o mesmo que nenhum estilo ativo. */
  estilos?: EstiloDoClube[]
}

export interface AtualizarMarcaEntrada {
  nome_do_clube: string
  cor_primaria: string
  cor_secundaria: string
  cor_acento: string
  tema_padrao: TemaDaMarca
  escudo_id?: string | null
  simbolo_secundario_id?: string | null
  icones?: Partial<Record<SlotDeIcone, string | null>>
}

export interface AtivoEnviado {
  id: string
  tipo: TipoDeAtivo
  mime: string
  largura: number
  altura: number
  tamanho: number
  url: string
}

export interface RegistroHistoricoMarca {
  id: string
  ator_id: string | null
  /** Quem fez. Nulo quando foi o sistema. */
  ator: { id: string; nome: string } | null
  acao: string
  item_tipo: string
  item_id: string
  justificativa: string
  dados: Record<string, unknown>
  criado_em: string
}

export interface PaginaDoHistoricoDaMarca {
  itens: RegistroHistoricoMarca[]
  tem_mais: boolean
}

export const POR_PAGINA = 20

export const MARCA_PADRAO_NEUTRA: MarcaConfiguracao = {
  nome_do_clube: 'Club Manager',
  cor_primaria: '#1D4ED8',
  cor_secundaria: '#334155',
  cor_acento: '#0369A1',
  tema_padrao: 'claro',
  escudo_url: null,
  simbolo_secundario_url: null,
  icones: {
    inicio: null,
    aprovacoes: null,
    financeiro: null,
    eventos: null,
    comunicacao: null,
    relatorios: null,
  },
  temas: {
    claro: {
      '--fundo': '#F8FAFC',
      '--superficie': '#FFFFFF',
      '--superficie-sutil': '#F1F5F9',
      '--borda': '#CBD5E1',
      '--borda-campo': '#7D8DA1',
      '--texto': '#0F172A',
      '--texto-suave': '#475569',
      '--ok': '#146C34',
      '--aviso': '#9A4206',
      '--erro': '#B91C1C',
      '--texto-sobre-erro': '#FFFFFF',
      '--marca-primaria': '#1D4ED8',
      '--marca-primaria-hover': '#1944BD',
      '--texto-sobre-primaria': '#FFFFFF',
      '--marca-secundaria': '#334155',
      '--texto-sobre-secundaria': '#FFFFFF',
      '--marca-acento': '#0369A1',
      '--texto-sobre-acento': '#FFFFFF',
      '--marca-superficie-destaque': '#E8EDFB',
      '--marca-texto-destaque': '#1D4ED8',
      '--destaque-fundo': '#11131C',
      '--destaque-luz': '#172F76',
      '--destaque-texto': '#F8FAFC',
      '--destaque-texto-suave': '#CBD5E1',
      '--destaque-aviso': '#FBBF24',
      '--destaque-acao': '#1D4ED8',
      '--destaque-texto-sobre-acao': '#FFFFFF',
      '--destaque-ok': '#4FE0A0',
      '--destaque-erro': '#FF8595',
      '--destaque-borda': '#3E4C76',
      '--destaque-filete': '#41558E',
      '--tela-fundo': '#F3F4FA',
      '--tela-luz': '#D5DDF5',
      '--tela-luz-suave': '#D1D9F5',
      '--cartao-fundo': '#FFFFFF',
      '--cartao-sutil': '#EDEFF7',
      '--cartao-borda': '#E0E3EF',
    },
    escuro: {
      '--fundo': '#0B1120',
      '--superficie': '#111827',
      '--superficie-sutil': '#1E293B',
      '--borda': '#334155',
      '--borda-campo': '#64748B',
      '--texto': '#F8FAFC',
      '--texto-suave': '#CBD5E1',
      '--ok': '#4ADE80',
      '--aviso': '#FBBF24',
      '--erro': '#F87171',
      '--texto-sobre-erro': '#0F172A',
      '--marca-primaria': '#547BE8',
      '--marca-primaria-hover': '#6F90EC',
      '--texto-sobre-primaria': '#0F172A',
      '--marca-secundaria': '#6982A5',
      '--texto-sobre-secundaria': '#0F172A',
      '--marca-acento': '#0487CE',
      '--texto-sobre-acento': '#0F172A',
      '--marca-superficie-destaque': '#1B2744',
      '--marca-texto-destaque': '#688BEB',
      '--destaque-fundo': '#11131C',
      '--destaque-luz': '#172F76',
      '--destaque-texto': '#F8FAFC',
      '--destaque-texto-suave': '#CBD5E1',
      '--destaque-aviso': '#FBBF24',
      '--destaque-acao': '#1D4ED8',
      '--destaque-texto-sobre-acao': '#FFFFFF',
      '--destaque-ok': '#4FE0A0',
      '--destaque-erro': '#FF8595',
      '--destaque-borda': '#3E4C76',
      '--destaque-filete': '#41558E',
      '--tela-fundo': '#07080D',
      '--tela-luz': '#102562',
      '--tela-luz-suave': '#131A30',
      '--cartao-fundo': '#11131C',
      '--cartao-sutil': '#1A1D29',
      '--cartao-borda': '#252938',
    },
    neutro: {
      '--fundo': '#F4F4F5',
      '--superficie': '#FFFFFF',
      '--superficie-sutil': '#E4E4E7',
      '--borda': '#D4D4D8',
      '--borda-campo': '#7B7B85',
      '--texto': '#18181B',
      '--texto-suave': '#52525B',
      '--ok': '#126330',
      '--aviso': '#8C3B05',
      '--erro': '#A91919',
      '--texto-sobre-erro': '#FFFFFF',
      '--marca-primaria': '#3E5EB7',
      '--marca-primaria-hover': '#3652A0',
      '--texto-sobre-primaria': '#FFFFFF',
      '--marca-secundaria': '#334155',
      '--texto-sobre-secundaria': '#FFFFFF',
      '--marca-acento': '#1F6185',
      '--texto-sobre-acento': '#FFFFFF',
      '--marca-superficie-destaque': '#F0F2F9',
      '--marca-texto-destaque': '#3E5EB7',
      '--destaque-fundo': '#27272A',
      '--destaque-luz': '#27272A',
      '--destaque-texto': '#F4F4F5',
      '--destaque-texto-suave': '#D4D4D8',
      '--destaque-aviso': '#FBBF24',
      '--destaque-acao': '#F4F4F5',
      '--destaque-texto-sobre-acao': '#18181B',
      '--destaque-ok': '#4FE0A0',
      '--destaque-erro': '#FF8595',
      '--destaque-borda': '#3F3F46',
      '--destaque-filete': '#71717A',
      '--tela-fundo': '#F4F4F5',
      '--tela-luz': '#F4F4F5',
      '--tela-luz-suave': '#F4F4F5',
      '--cartao-fundo': '#FFFFFF',
      '--cartao-sutil': '#E4E4E7',
      '--cartao-borda': '#D4D4D8',
    },
  },
  avisos_contraste: [],
}

const base = '/marca'

export const marcaApi = {
  obter: () => apiGet<MarcaConfiguracao>(`${base}/`),
  atualizar: (dados: AtualizarMarcaEntrada) => apiPut<MarcaConfiguracao>(`${base}/`, dados),
  enviarAtivo: (chave: GuardadorDeChave, tipo: TipoDeAtivo, arquivo: File) => {
    const formData = new FormData()
    formData.append('tipo', tipo)
    formData.append('arquivo', arquivo)
    return apiPostFormComChave<AtivoEnviado>(chave, `${base}/ativos/`, formData)
  },
  estilos: () => apiGet<EstiloDaGestao[]>(`${base}/estilos/`),
  previaDoEstilo: (fundo: EstiloEntrada['base'], cor: string) =>
    apiGet<PreviaDoEstilo>(`${base}/estilos/previa/?${new URLSearchParams({ base: fundo, cor })}`),
  criarEstilo: (chave: GuardadorDeChave, dados: EstiloEntrada) =>
    apiPostComChave<EstiloDaGestao>(chave, `${base}/estilos/`, dados),
  editarEstilo: (id: string, dados: EstiloEntrada) =>
    apiPost<EstiloDaGestao>(`${base}/estilos/${id}/editar/`, dados),
  desativarEstilo: (id: string) => apiPost<EstiloDaGestao>(`${base}/estilos/${id}/desativar/`),
  reativarEstilo: (id: string) => apiPost<EstiloDaGestao>(`${base}/estilos/${id}/reativar/`),
  restaurar: (justificativa = '') =>
    apiPost<MarcaConfiguracao>(`${base}/restaurar/`, { justificativa }),
  /** Do mais novo para o mais antigo. `antes` é o ID do último registro já recebido. */
  historico: (antes?: string) =>
    apiGet<PaginaDoHistoricoDaMarca>(
      `${base}/historico/?limite=${POR_PAGINA}${antes ? `&antes=${encodeURIComponent(antes)}` : ''}`,
    ),
}
