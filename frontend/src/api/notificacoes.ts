import { apiGet, apiPost, apiPut } from './client'

/** Uma notificação como a caixa mostra. O texto é sempre exibido como texto, nunca como HTML. */
export interface Notificacao {
  id: string
  tipo: string
  pede_acao: boolean
  titulo: string
  texto: string
  caminho: string
  criada_em: string
  lida_em: string | null
}

export interface PaginaDaCaixa {
  itens: Notificacao[]
  tem_mais: boolean
}

export interface Resumo {
  nao_lidas: number
  mais_recente_id: string | null
}

export interface Preferencias {
  aviso_na_tela: boolean
  email_informativos: boolean
}

const base = '/notificacoes'

/** Quantas notificações a caixa pede por vez (a API aceita de 1 a 50). */
export const POR_PAGINA = 20

export const notificacoes = {
  resumo: () => apiGet<Resumo>(`${base}/resumo/`),
  /** As da caixa, da mais recente para a mais antiga. `antes` é o ID da última já recebida. */
  caixa: (antes?: string, limite = POR_PAGINA, soNaoLidas = false) => {
    const pagina = antes ? `&antes=${encodeURIComponent(antes)}` : ''
    const filtro = soNaoLidas ? '&nao_lidas=1' : ''
    return apiGet<PaginaDaCaixa>(`${base}/?limite=${limite}${pagina}${filtro}`)
  },
  ler: (id: string) => apiPost<Notificacao>(`${base}/${id}/ler/`),
  lerTodas: () => apiPost<{ marcadas: number }>(`${base}/ler-todas/`),
  preferencias: () => apiGet<Preferencias>(`${base}/preferencias/`),
  /**
   * Manda só as chaves que o site mostra: a API também devolve a do push, que só o app muda, e reenviar o valor
   * lido desfaria uma mudança feita no app enquanto a página estava aberta (RF-159).
   */
  salvarPreferencias: ({ aviso_na_tela, email_informativos }: Preferencias) =>
    apiPut<Preferencias>(`${base}/preferencias/`, { aviso_na_tela, email_informativos }),
}
