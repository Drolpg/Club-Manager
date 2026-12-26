import { TEXTOS } from '@/textos'

interface Origem {
  tipo: string
  nome: string | null
}

/** De onde vem uma permissão, com os rótulos do site. Um tipo desconhecido aparece como a API o manda. */
export function descreverOrigem({ tipo, nome }: Origem): string {
  return TEXTOS.permissoes.origens[tipo]?.(nome ?? '') ?? tipo
}
