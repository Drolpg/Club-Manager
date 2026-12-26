// Fábricas e rotas falsas dos documentos e das atas. Datas fixas em dezembro de 2026, no fuso do clube.
import type { components } from '@/api/esquema'

import { json, type Responder } from './apiFalsa'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from './financeiroFalso'

type DocumentoDaLista = components['schemas']['Documento']
type DetalheDoDocumento = components['schemas']['DetalheDoDocumento']
type VersaoDoDocumento = components['schemas']['Versao']

export const ACOES_DE_COMUNICACAO = 'GET /api/v1/comunicacao/acoes/'
export const REFERENCIAS_DA_COMUNICACAO = 'GET /api/v1/comunicacao/referencias/'
export const LISTA_DE_DOCUMENTOS = 'GET /api/v1/comunicacao/documentos/'
export const ENVIAR_DOCUMENTO = 'POST /api/v1/comunicacao/documentos/'
export const REGISTRAR_ATA = 'POST /api/v1/comunicacao/documentos/atas/'

export const ID_DO_DOCUMENTO = '0b9e4f2a-0000-4000-8000-0000000000d1'
export const ID_DA_ATA = '0b9e4f2a-0000-4000-8000-0000000000d2'
export const ID_DA_CATEGORIA_INSTITUCIONAL = '0b9e4f2a-0000-4000-8000-0000000000c1'
export const ID_DA_CATEGORIA_FINANCEIRA = '0b9e4f2a-0000-4000-8000-0000000000c2'
export const PESSOA_QUE_ENVIOU = { id: '0b9e4f2a-0000-4000-8000-0000000000f1', nome: 'Paula Proponente' }

export const DETALHE_DO_DOCUMENTO = `GET /api/v1/comunicacao/documentos/${ID_DO_DOCUMENTO}/`
export const ARQUIVO_VIGENTE = `GET /api/v1/comunicacao/documentos/${ID_DO_DOCUMENTO}/arquivo/`
export const ARQUIVO_DA_VERSAO_1 = `GET /api/v1/comunicacao/documentos/${ID_DO_DOCUMENTO}/versoes/1/arquivo/`
export const NOVA_VERSAO = `POST /api/v1/comunicacao/documentos/${ID_DO_DOCUMENTO}/versoes/`
export const ARQUIVAR = `POST /api/v1/comunicacao/documentos/${ID_DO_DOCUMENTO}/arquivar/`
export const DESARQUIVAR = `POST /api/v1/comunicacao/documentos/${ID_DO_DOCUMENTO}/desarquivar/`

export const CATEGORIA_INSTITUCIONAL = { id: ID_DA_CATEGORIA_INSTITUCIONAL, nome: 'Institucional' }
export const CATEGORIA_FINANCEIRA = { id: ID_DA_CATEGORIA_FINANCEIRA, nome: 'Financeiro' }

export function documentoDaLista(parcial: Partial<DocumentoDaLista> = {}): DocumentoDaLista {
  return {
    id: ID_DO_DOCUMENTO,
    tipo: 'DOCUMENTO',
    titulo: 'Estatuto do clube',
    descricao: 'Versão para consulta',
    categoria: CATEGORIA_INSTITUCIONAL,
    data_da_reuniao: null,
    enviado_por: PESSOA_QUE_ENVIOU,
    situacao: 'VIGENTE',
    versao_atual: 2,
    arquivo: { nome: 'estatuto.pdf', mime: 'application/pdf', tamanho: 870400 },
    criado_em: '2026-12-02T10:00:00-03:00',
    acoes: [],
    ...parcial,
  }
}

export function ataDaLista(parcial: Partial<DocumentoDaLista> = {}): DocumentoDaLista {
  return documentoDaLista({
    id: ID_DA_ATA,
    tipo: 'ATA',
    titulo: 'Ata da reunião de dezembro',
    descricao: '',
    categoria: null,
    data_da_reuniao: '2026-12-12',
    versao_atual: 1,
    arquivo: { nome: 'ata.pdf', mime: 'application/pdf', tamanho: 1258292 },
    ...parcial,
  })
}

export function paginaDeDocumentos(itens: DocumentoDaLista[], temMais = false): Responder {
  return () => json(200, { itens, tem_mais: temMais })
}

export function versaoDoDocumento(parcial: Partial<VersaoDoDocumento> = {}): VersaoDoDocumento {
  return {
    numero: 1,
    motivo: '',
    enviada_por: PESSOA_QUE_ENVIOU,
    enviada_em: '2026-12-02T10:00:00-03:00',
    situacao: 'SUBSTITUIDA',
    nome: 'estatuto-v1.pdf',
    mime: 'application/pdf',
    tamanho: 512000,
    ...parcial,
  }
}

export function detalheDoDocumento(parcial: Partial<DetalheDoDocumento> = {}): DetalheDoDocumento {
  const { acoes, versoes, comunicados, ...lista } = {
    ...documentoDaLista(),
    versoes: [
      versaoDoDocumento(),
      versaoDoDocumento({
        numero: 2,
        motivo: 'Correção do artigo 5',
        enviada_em: '2026-12-05T09:30:00-03:00',
        situacao: 'VIGENTE',
        nome: 'estatuto.pdf',
        tamanho: 870400,
      }),
    ],
    comunicados: [] as { id: string; titulo: string }[],
    acoes: [] as string[],
  }
  return { ...lista, acoes, versoes, comunicados, ...parcial }
}

export function referenciasDaComunicacao(): Responder {
  return () =>
    json(200, {
      categorias: [CATEGORIA_INSTITUCIONAL, CATEGORIA_FINANCEIRA],
      tipos: [],
      reacoes: [],
    })
}

/** Um arquivo para o download falso: os bytes e o tipo que a API devolve com ele. */
export function arquivoParaBaixar(tipo = 'application/pdf'): Responder {
  return () =>
    new Response(new Uint8Array([37, 80, 68, 70]).buffer, {
      status: 200,
      headers: { 'Content-Type': tipo, 'Cache-Control': 'private, no-store' },
    })
}

/** Rotas dos documentos sobre as rotas base de um usuário logado; `acoes` são as ações da comunicação. */
export function apiDeDocumentos(acoes: string[], extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      [ACOES_DE_COMUNICACAO]: () => json(200, { acoes }),
      [REFERENCIAS_DA_COMUNICACAO]: referenciasDaComunicacao(),
      [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([]),
      ...extras,
    }),
  )
}
