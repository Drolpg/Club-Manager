// O conteúdo de uma versão é do módulo dono do tipo. O app reconhece o gasto pela forma do conteúdo que a API
// devolve, e não pelo código do tipo: o app não escreve códigos com a forma de um código de permissão
// (RNF-16).
import { dataDoInicio, horaDoInicio } from '@/formatos/data'

export interface ItemDoGasto {
  descricao: string
  valor: string
}

export interface ConteudoDoGasto {
  descricao: string
  categoria: string
  setor: string
  itens: ItemDoGasto[]
  cotacao: { id: string; nome: string } | null
}

type Objeto = Record<string, unknown>

function eObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

const eTexto = (valor: unknown): valor is string => typeof valor === 'string'

function itensDoGasto(valor: unknown): ItemDoGasto[] | null {
  if (!Array.isArray(valor) || valor.length === 0) return null
  const itens = valor.filter(
    (item): item is ItemDoGasto => eObjeto(item) && eTexto(item.descricao) && eTexto(item.valor),
  )
  if (itens.length !== valor.length) return null
  return itens.map((item) => ({ descricao: item.descricao, valor: item.valor }))
}

/** O conteúdo do gasto, quando o conteúdo tem a forma dele; senão, nulo (e a tela mostra o genérico). */
export function conteudoDoGasto(conteudo: unknown): ConteudoDoGasto | null {
  if (!eObjeto(conteudo)) return null
  const { descricao, categoria_id, categoria_nome, setor_id, setor_nome, cotacao_id, cotacao_nome } = conteudo
  const itens = itensDoGasto(conteudo.itens)
  if (!eTexto(descricao) || !eTexto(categoria_id) || !eTexto(setor_id) || !itens) return null
  if (!eTexto(categoria_nome) || !eTexto(setor_nome)) return null
  if (cotacao_id !== null && !eTexto(cotacao_id)) return null
  return {
    descricao,
    categoria: categoria_nome || categoria_id,
    setor: setor_nome || setor_id,
    itens,
    cotacao: cotacao_id ? { id: cotacao_id, nome: eTexto(cotacao_nome) ? cotacao_nome : '' } : null,
  }
}

export interface VersaoEditavelDoGasto {
  descricao: string
  categoriaId: string
  setorId: string
  itens: ItemDoGasto[]
  cotacao: { id: string; nome: string } | null
  saidaOrigemId: string | null
}

/**
 * Os valores da versão atual para reenviar ou editar o gasto: os IDs de categoria e setor, a cotação e a
 * saída de origem (num complemento), que vão sem mudança. Conteúdo sem a forma do gasto devolve nulo.
 */
export function versaoEditavelDoGasto(conteudo: unknown): VersaoEditavelDoGasto | null {
  if (!eObjeto(conteudo)) return null
  const { descricao, categoria_id, setor_id, cotacao_id, cotacao_nome, saida_origem_id } = conteudo
  const itens = itensDoGasto(conteudo.itens)
  if (!eTexto(descricao) || !eTexto(categoria_id) || !eTexto(setor_id) || !itens) return null
  if (cotacao_id !== null && cotacao_id !== undefined && !eTexto(cotacao_id)) return null
  return {
    descricao,
    categoriaId: categoria_id,
    setorId: setor_id,
    itens,
    cotacao: cotacao_id ? { id: cotacao_id, nome: eTexto(cotacao_nome) ? cotacao_nome : '' } : null,
    saidaOrigemId: eTexto(saida_origem_id) && saida_origem_id ? saida_origem_id : null,
  }
}

export interface ConteudoDoEvento {
  eventoId: string
  titulo: string
  data: string
  hora: string
  local: string
  categoria: string
  envolveCusto: boolean
}

/** O conteúdo da solicitação de um evento, quando tem a forma dele (evento, título e início); senão, nulo. */
export function conteudoDoEvento(conteudo: unknown): ConteudoDoEvento | null {
  if (!eObjeto(conteudo)) return null
  const { evento_id, titulo, inicio, local, categoria_nome, envolve_custo } = conteudo
  if (!eTexto(evento_id) || !evento_id || !eTexto(titulo) || !eTexto(inicio)) return null
  return {
    eventoId: evento_id,
    titulo,
    data: dataDoInicio(inicio),
    hora: horaDoInicio(inicio),
    local: eTexto(local) ? local : '',
    categoria: eTexto(categoria_nome) ? categoria_nome : '',
    envolveCusto: envolve_custo === true,
  }
}
