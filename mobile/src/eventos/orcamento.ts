// Sugestões do formulário do orçamento, as mesmas do site: são só valores iniciais que a pessoa muda.
import { TEXTOS } from '@/textos'

const LIMITE_DA_DESCRICAO = 200

export function descricaoSugerida(titulo: string): string {
  return TEXTOS.descricaoSugeridaDoOrcamento(titulo).slice(0, LIMITE_DA_DESCRICAO)
}

/** A categoria de saída chamada "Eventos" ou, sem ela, a primeira da lista. */
export function categoriaSugerida(categorias: { id: string; nome: string }[]): string | null {
  return (categorias.find((categoria) => categoria.nome === 'Eventos') ?? categorias[0])?.id ?? null
}
