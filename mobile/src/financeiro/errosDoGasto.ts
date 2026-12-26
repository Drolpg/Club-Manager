// Os erros dos itens do gasto chegam em duas formas: os de formato, por posição do item (o validador da API
// devolve um objeto indexado), e os de regra, numa lista de textos para a lista inteira (RF-073, RNF-16).
import { ErroDaApi } from '@/api/erros'
import { TEXTOS } from '@/textos'

export interface ErrosDoItem {
  descricao?: string[]
  valor?: string[]
}

export interface ErrosDosItens {
  lista: string[]
  porItem: Record<number, ErrosDoItem>
}

const CAMPOS_DO_ITEM = ['descricao', 'valor'] as const

function texto(valor: unknown): string | null {
  if (typeof valor === 'string') return valor
  if (typeof valor === 'object' && valor !== null && 'message' in valor) {
    return String((valor as { message: unknown }).message)
  }
  return null
}

function textos(valor: unknown): string[] | null {
  if (!Array.isArray(valor)) return null
  const lista = valor.map(texto)
  return lista.every((item): item is string => item !== null) ? lista : null
}

/** Os erros da lista de itens e de cada item; o que não tiver a forma esperada vira "Confira os itens.". */
export function errosDosItens(erro: unknown): ErrosDosItens {
  const vazio: ErrosDosItens = { lista: [], porItem: {} }
  if (!(erro instanceof ErroDaApi) || erro.codigo !== 'VALIDATION_ERROR') return vazio
  if (typeof erro.detalhes !== 'object' || erro.detalhes === null) return vazio
  const itens = (erro.detalhes as Record<string, unknown>).itens
  if (itens === undefined) return vazio

  const plana = textos(itens)
  if (plana) return { lista: plana, porItem: {} }

  const porItem: Record<number, ErrosDoItem> = {}
  let desconhecido = typeof itens !== 'object' || itens === null
  for (const [chave, campos] of Object.entries((itens as Record<string, unknown>) ?? {})) {
    const posicao = /^\d+$/.test(chave) ? Number.parseInt(chave, 10) : null
    if (posicao === null || typeof campos !== 'object' || campos === null || Array.isArray(campos)) {
      desconhecido = true
      continue
    }
    const doItem: ErrosDoItem = {}
    for (const campo of CAMPOS_DO_ITEM) {
      const mensagens = textos((campos as Record<string, unknown>)[campo])
      if (mensagens) doItem[campo] = mensagens
    }
    porItem[posicao] = doItem
  }
  return { lista: desconhecido ? [TEXTOS.confiraOsItens] : [], porItem }
}
