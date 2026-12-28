import type { GuardadorDeChave } from './chaveDeEnvio'
import { apiGet, apiPost, apiPostFormComChave } from './client'

/** A versão oferecida, como qualquer pessoa que entrou a vê. */
export interface VersaoOferecida {
  id: string
  versao: string
  codigo: number
  novidades: string
  /** Em bytes. */
  tamanho: number
  publicada_em: string
  arquivo_url: string
}

export interface VersaoDoAplicativo {
  id: string
  versao: string
  codigo: number
  novidades: string
  tamanho: number
  sha256: string
  /** Se é a oferecida agora. */
  atual: boolean
  /** Falso depois de restaurar uma cópia noutra máquina: basta reenviar o mesmo arquivo. */
  arquivo_no_servidor: boolean
  publicada_por: string
  publicada_em: string
  retirada_por: string | null
  retirada_em: string | null
  motivo_da_retirada: string
}

export interface PaginaDeVersoes {
  itens: VersaoDoAplicativo[]
  tem_mais: boolean
}

const base = '/aplicativo'
const POR_PAGINA = '20'

export const aplicativo = {
  versaoAtual: () =>
    apiGet<{ versao: VersaoOferecida | null; atualizar: boolean }>(`${base}/versao-atual/`),
  /** `antes` é o código da última versão recebida. */
  versoes: (antes?: number) => {
    const consulta = new URLSearchParams({ limite: POR_PAGINA })
    if (antes !== undefined) consulta.set('antes', String(antes))
    return apiGet<PaginaDeVersoes>(`${base}/versoes/?${consulta}`)
  },
  publicar: (chave: GuardadorDeChave, arquivo: File, novidades: string) => {
    const formData = new FormData()
    formData.append('arquivo', arquivo)
    formData.append('novidades', novidades)
    return apiPostFormComChave<VersaoDoAplicativo>(chave, `${base}/versoes/`, formData)
  },
  retirar: (id: string, motivo: string) =>
    apiPost<VersaoDoAplicativo>(`${base}/versoes/${id}/retirar/`, { motivo }),
}
