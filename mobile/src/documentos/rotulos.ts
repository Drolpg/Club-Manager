// Os códigos da API de documentos como texto para o usuário. Um código que o catálogo não conhece aparece
// como veio, em vez de sumir.
import { dataDaApi } from '@/formatos/data'
import { TEXTOS } from '@/textos'

export const textoDoTipo = (tipo: string): string => TEXTOS.tiposDeDocumento[tipo] ?? tipo

export const textoDaSituacaoDoDocumento = (situacao: string): string =>
  TEXTOS.situacoesDoDocumento[situacao] ?? situacao

export const textoDaSituacaoDaVersao = (situacao: string): string =>
  TEXTOS.situacoesDaVersao[situacao] ?? situacao

interface OrigemDoDocumento {
  categoria: { nome: string } | null
  data_da_reuniao: string | null
}

/** A categoria do documento, ou a reunião da ata; sem nenhuma das duas, o texto vazio. */
export function origemDoDocumento({ categoria, data_da_reuniao }: OrigemDoDocumento): string {
  if (categoria) return categoria.nome
  return data_da_reuniao ? TEXTOS.reuniaoDe(dataDaApi(data_da_reuniao)) : ''
}
