// Fábricas e rotas falsas do feed e dos comunicados. Datas fixas em dezembro de 2026, no fuso do clube.
import type { components } from '@/api/esquema'

import { json, type Responder } from './apiFalsa'
import { ACOES_DE_COMUNICACAO, apiDeDocumentos } from './documentosFalsos'

type Comunicado = components['schemas']['Comunicado']
type Comentario = components['schemas']['Comentario']

export { ACOES_DE_COMUNICACAO }

export const LISTA_DO_FEED = 'GET /api/v1/comunicacao/comunicados/'
export const DESPUBLICADOS = 'GET /api/v1/comunicacao/comunicados/despublicados/'
export const PUBLICAR = 'POST /api/v1/comunicacao/comunicados/'

export const ID_DO_COMUNICADO = '0b9e4f2a-0000-4000-8000-0000000000a1'
export const ID_DO_FIXADO = '0b9e4f2a-0000-4000-8000-0000000000a2'
export const ID_DO_COMENTARIO = '0b9e4f2a-0000-4000-8000-0000000000b1'

export const AUTOR_DO_COMUNICADO = { id: '0b9e4f2a-0000-4000-8000-0000000000f2', nome: 'Carlos Autor' }
export const AUTOR_DO_COMENTARIO = { id: '0b9e4f2a-0000-4000-8000-0000000000f3', nome: 'Bia Diretora' }

export const DETALHE_DO_COMUNICADO = `GET /api/v1/comunicacao/comunicados/${ID_DO_COMUNICADO}/`
export const EDITAR = `POST /api/v1/comunicacao/comunicados/${ID_DO_COMUNICADO}/editar/`
export const FIXAR = `POST /api/v1/comunicacao/comunicados/${ID_DO_COMUNICADO}/fixar/`
export const DESAFIXAR = `POST /api/v1/comunicacao/comunicados/${ID_DO_COMUNICADO}/desafixar/`
export const DESPUBLICAR = `POST /api/v1/comunicacao/comunicados/${ID_DO_COMUNICADO}/despublicar/`
export const REPUBLICAR = `POST /api/v1/comunicacao/comunicados/${ID_DO_COMUNICADO}/republicar/`
export const REACAO = `POST /api/v1/comunicacao/comunicados/${ID_DO_COMUNICADO}/reacao/`
export const COMENTARIOS_DO_COMUNICADO =
  `GET /api/v1/comunicacao/comunicados/${ID_DO_COMUNICADO}/comentarios/`
export const COMENTAR = `POST /api/v1/comunicacao/comunicados/${ID_DO_COMUNICADO}/comentarios/`

export const EDITAR_COMENTARIO = `POST /api/v1/comunicacao/comentarios/${ID_DO_COMENTARIO}/editar/`
export const OCULTAR_COMENTARIO = `POST /api/v1/comunicacao/comentarios/${ID_DO_COMENTARIO}/ocultar/`
export const REEXIBIR_COMENTARIO = `POST /api/v1/comunicacao/comentarios/${ID_DO_COMENTARIO}/reexibir/`

export const PESSOA_BIA = { id: '0b9e4f2a-0000-4000-8000-0000000000f4', nome: 'Bia Diretora' }
export const PESSOA_DIOGO = { id: '0b9e4f2a-0000-4000-8000-0000000000f5', nome: 'Diogo Tesoureiro' }

export const CONTAGEM_VAZIA = { CIENTE: 0, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 }

export function comunicadoDaLista(parcial: Partial<Comunicado> = {}): Comunicado {
  return {
    id: ID_DO_COMUNICADO,
    tipo: 'COMUNICADO',
    titulo: 'Assembleia de dezembro',
    texto: 'Convocação para a reunião ordinária.',
    autor: AUTOR_DO_COMUNICADO,
    situacao: 'PUBLICADO',
    fixado: false,
    fixado_em: null,
    publicado_em: '2026-12-10T14:30:00-03:00',
    editado: false,
    editado_em: null,
    despublicado: null,
    documentos: [],
    reacoes: { contagem: { ...CONTAGEM_VAZIA }, minha: null },
    total_de_comentarios: 0,
    acoes: ['reagir', 'comentar'],
    ...parcial,
  }
}

export function comunicadoFixado(parcial: Partial<Comunicado> = {}): Comunicado {
  return comunicadoDaLista({
    id: ID_DO_FIXADO,
    titulo: 'Aviso fixado da diretoria',
    fixado: true,
    fixado_em: '2026-12-11T09:00:00-03:00',
    ...parcial,
  })
}

export function paginaDoFeed(
  fixados: Comunicado[] = [],
  itens: Comunicado[] = [],
  temMais = false,
): Responder {
  return () => json(200, { fixados, itens, tem_mais: temMais })
}

export function detalheDoComunicado(parcial: Partial<Comunicado> = {}): Comunicado {
  const base = comunicadoDaLista()
  return {
    ...base,
    reacoes: {
      ...base.reacoes,
      quem: { CIENTE: [], DE_ACORDO: [], DUVIDA: [], COMEMORACAO: [] },
    },
    ...parcial,
  }
}

export function comentarioDoComunicado(parcial: Partial<Comentario> = {}): Comentario {
  return {
    id: ID_DO_COMENTARIO,
    autor: AUTOR_DO_COMENTARIO,
    texto: 'Confirmo presença.',
    situacao: 'VISIVEL',
    criado_em: '2026-12-10T15:00:00-03:00',
    editado: false,
    editado_em: null,
    oculto: null,
    acoes: [],
    ...parcial,
  }
}

export function paginaDeComentarios(itens: Comentario[] = [], temMais = false): Responder {
  return () => json(200, { itens, tem_mais: temMais })
}

export function acoesDoFeed(...extras: string[]): string[] {
  return ['ver_feed', ...extras]
}

export function apiDoFeed(acoes: string[] = ['ver_feed'], extras: Record<string, Responder> = {}) {
  return apiDeDocumentos(acoes, {
    [LISTA_DO_FEED]: paginaDoFeed(),
    [DESPUBLICADOS]: () => json(200, { itens: [], tem_mais: false }),
    ...extras,
  })
}

/** A resposta de `reacao/`: as contagens, a reação de quem pediu e quem reagiu (a API é quem decide). */
export function respostaDeReacao(
  contagem: Partial<Record<string, number>> = {},
  minha: string | null = null,
  quem: Record<string, { id: string; nome: string }[]> = {},
): Responder {
  return () =>
    json(200, {
      contagem: { ...CONTAGEM_VAZIA, ...contagem },
      minha,
      quem: { CIENTE: [], DE_ACORDO: [], DUVIDA: [], COMEMORACAO: [], ...quem },
    })
}

/** Um documento vinculado a um comunicado, como a API o devolve na lista e no detalhe. */
export function documentoDoComunicado(parcial: Partial<Comunicado['documentos'][number]> = {}) {
  return {
    id: '0b9e4f2a-0000-4000-8000-0000000000d1',
    titulo: 'Estatuto do clube',
    tipo: 'DOCUMENTO',
    situacao: 'VIGENTE',
    ...parcial,
  }
}

/**
 * Os comentários de um comunicado como a API os serve: do mais antigo ao mais novo, `tamanho` por página,
 * com o cursor `depois` (o ID do último já recebido). `comentar` acrescenta ao fim, como o servidor.
 */
export function servidorDeComentarios(inicial: Comentario[] = [], tamanho = 20) {
  const itens = [...inicial]
  const pedidos: (string | null)[] = []
  const listar: Responder = (pedido) => {
    const depois = new URL(pedido.url).searchParams.get('depois')
    pedidos.push(depois)
    const inicio = depois ? itens.findIndex((item) => item.id === depois) + 1 : 0
    const pagina = itens.slice(inicio, inicio + tamanho)
    return json(200, { itens: pagina, tem_mais: inicio + tamanho < itens.length })
  }
  const comentar: Responder = async (pedido) => {
    const corpo = (await pedido.json()) as { texto: string }
    const novo = comentarioDoComunicado({ id: `novo-${itens.length + 1}`, texto: corpo.texto })
    itens.push(novo)
    return json(201, novo)
  }
  return { itens, pedidos, listar, comentar }
}
