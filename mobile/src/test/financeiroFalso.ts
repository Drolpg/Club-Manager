// Fábricas e cliente falso para testes de cobranças no app, com suporte a multipart sem alterar apiFalsa.ts.
import type { components } from '@/api/esquema'
import {
  json,
  semConteudo,
  sessaoAtual,
  USUARIO_A,
  type PedidoRegistrado,
  type Responder,
} from '@/test/apiFalsa'
import { marcaDoClube } from '@/test/marcaFalsa'

export type CobrancaItem = components['schemas']['CobrancaItem']
export type CobrancaDetalhe = components['schemas']['CobrancaDetalhe']
export type FinanceiroCategoria = components['schemas']['FinanceiroCategoria']
export type ChavePix = components['schemas']['ChavePix']
export type FinanceiroPessoa = components['schemas']['FinanceiroPessoa']
export type FinanceiroHistorico = components['schemas']['FinanceiroHistorico']
export type FinanceiroPagamento = components['schemas']['FinanceiroPagamento']

export const PESSOA_ANA: FinanceiroPessoa = {
  id: USUARIO_A.id,
  nome: 'Ana Diretora',
}

export const PESSOA_BRUNO: FinanceiroPessoa = {
  id: '0190a0b0-0000-7000-8000-0000000000b2',
  nome: 'Bruno Tesoureiro',
}

export const PESSOA_CARLA: FinanceiroPessoa = {
  id: '0190a0b0-0000-7000-8000-0000000000c4',
  nome: 'Carla Secretaria',
}

export const CATEGORIA_MENSALIDADE: FinanceiroCategoria = {
  id: '0190c000-0000-7000-8000-000000000001',
  nome: 'Mensalidade',
  natureza: 'ENTRADA',
  ativa: true,
  criada_em: '2026-11-01T10:00:00Z',
  acoes: [],
}

export const CATEGORIA_UNIFORME: FinanceiroCategoria = {
  id: '0190c000-0000-7000-8000-000000000002',
  nome: 'Uniforme',
  natureza: 'ENTRADA',
  ativa: true,
  criada_em: '2026-11-02T10:00:00Z',
  acoes: [],
}

export const CHAVE_PIX_PADRAO: ChavePix = {
  id: '0190d000-0000-7000-8000-000000000001',
  tipo: 'EMAIL',
  chave: 'pix@clube.example',
  nome_recebedor: 'Clube Exemplo',
  cidade: 'Curitiba',
  padrao: true,
  ativa: true,
  criada_em: '2026-11-01T10:00:00Z',
  acoes: [],
}

export const SVG_QR_MINIMO =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4">' +
  '<rect width="4" height="4" fill="#ffffff"/>' +
  '<path fill="#000000" d="M0 0h1v1h-1zM1 0h1v1h-1zM2 2h1v1h-1zM3 3h1v1h-1z"/>' +
  '</svg>'

export function itemDeCobranca(parcial: Partial<CobrancaItem> = {}): CobrancaItem {
  return {
    id: '0190e000-0000-7000-8000-000000000001',
    devedor: PESSOA_ANA,
    categoria_id: CATEGORIA_MENSALIDADE.id,
    categoria_nome: CATEGORIA_MENSALIDADE.nome,
    descricao: 'Mensalidade de dezembro',
    valor: '150.00',
    vencimento: '2026-12-20',
    situacao: 'ABERTA',
    tem_questionamento_aberto: false,
    tem_convocacao_aberta: false,
    recorrencia_id: null,
    competencia: '',
    cobranca_origem_id: null,
    criada_em: '2026-12-01T12:00:00Z',
    ...parcial,
  }
}

export function detalheDaCobranca(parcial: Partial<CobrancaDetalhe> = {}): CobrancaDetalhe {
  const base = itemDeCobranca(parcial)
  return {
    ...base,
    limite_de_inadimplencia: 30,
    chave_pix_id: CHAVE_PIX_PADRAO.id,
    pix_chave: CHAVE_PIX_PADRAO.chave,
    pix_nome_recebedor: CHAVE_PIX_PADRAO.nome_recebedor,
    pix_cidade: CHAVE_PIX_PADRAO.cidade,
    pix_copia_e_cola: '00020126390014br.gov.bcb.pix0117pix@clube.example5204000053039865802BR',
    qrcode_svg: SVG_QR_MINIMO,
    pausada_por_questionamento_em: null,
    dias_pausados_inadimplencia: 0,
    isencao: null,
    cancelamento: null,
    perdao: null,
    paga_em: null,
    encerrada_em: null,
    atualizada_em: '2026-12-01T12:00:00Z',
    pagamentos: [],
    questionamentos: [],
    convocacao: null,
    renegociacao: null,
    parcelas: [],
    estorno: null,
    acoes: ['registrar_pagamento', 'questionar'],
    ...parcial,
  }
}

export function registroDoHistorico(parcial: Partial<FinanceiroHistorico> = {}): FinanceiroHistorico {
  return {
    acao: 'COBRANCA_CRIADA',
    ator: PESSOA_BRUNO,
    justificativa: '',
    dados: {},
    criado_em: '2026-12-01T12:00:00Z',
    ...parcial,
  }
}

export function paginaDeCobrancas(itens: CobrancaItem[], tem_mais = false) {
  return () => json(200, { itens, tem_mais })
}

export interface PedidoFinanceiro extends PedidoRegistrado {
  url: string
  parametros: URLSearchParams
  tipoConteudo: string | null
  camposMultipart: Record<string, unknown> | null
}

function extrairPartes(valor: unknown): Record<string, unknown> | null {
  if (!valor || typeof valor !== 'object') return null
  if ('_parts' in valor && Array.isArray((valor as { _parts: unknown[] })._parts)) {
    const mapa: Record<string, unknown> = {}
    for (const par of (valor as { _parts: [string, unknown][] })._parts) {
      mapa[par[0]] = par[1]
    }
    return mapa
  }
  if (typeof (valor as FormData).entries === 'function') {
    const mapa: Record<string, unknown> = {}
    for (const [chave, dado] of (valor as FormData).entries()) {
      mapa[chave] = dado
    }
    return mapa
  }
  return null
}

async function lerMultipartDeTexto(
  texto: string,
  tipoConteudo: string | null,
  anexosCapturados: Map<string, unknown>,
): Promise<Record<string, unknown> | null> {
  if (!texto.includes('Content-Disposition: form-data')) return null
  const boundary = /boundary=([^\s;]+)/i.exec(tipoConteudo ?? '')?.[1]
  const partes = boundary ? texto.split(`--${boundary}`) : texto.split(/--[^\r\n]+/)
  const mapa: Record<string, unknown> = {}
  for (const parte of partes) {
    const cab = /name="([^"]+)"(?:;\s*filename="([^"]+)")?/.exec(parte)
    if (!cab) continue
    const [, nome, arquivo] = cab
    const ct = /Content-Type:\s*([^\r\n]+)/i.exec(parte)?.[1]?.trim()
    const sep = parte.indexOf('\r\n\r\n')
    const valor = sep >= 0 ? parte.slice(sep + 4).replace(/\r\n$/, '') : ''
    if (arquivo && nome) {
      mapa[nome] = { name: arquivo, type: ct ?? '', conteudo: valor }
    } else if (nome) {
      if (valor === '[object Object]' && anexosCapturados.has(nome)) {
        const capturado = anexosCapturados.get(nome) as {
          name: string
          type: string
          bytes?: () => Promise<Uint8Array>
        }
        if (typeof capturado.bytes === 'function') {
          const dados = await capturado.bytes()
          mapa[nome] = { name: capturado.name, type: capturado.type, bytes: dados }
        } else {
          mapa[nome] = capturado
        }
      } else {
        mapa[nome] = valor
      }
    }
  }
  return mapa
}

/**
 * Cliente HTTP falso compatível com `abrirApp` que registra URL, query params e aceita JSON ou multipart
 * sem falhar com `JSON.parse` em envios de comprovante.
 */
export function apiFinanceiroFalsa(rotas: Record<string, Responder> = {}) {
  const pedidos: PedidoFinanceiro[] = []
  const anexosCapturados = new Map<string, unknown>()
  const appendOriginal = FormData.prototype.append
  jest.spyOn(FormData.prototype, 'append').mockImplementation(function (
    this: FormData,
    chave: string,
    valor: unknown,
    ...resto: unknown[]
  ) {
    if (
      valor &&
      typeof valor === 'object' &&
      ('uri' in valor || 'bytes' in valor) &&
      'name' in valor &&
      'type' in valor
    ) {
      anexosCapturados.set(chave, valor)
    }
    return (appendOriginal as (...args: unknown[]) => void).apply(this, [chave, valor, ...resto])
  })

  let semRede = false
  const fetch = jest.fn(async (pedido: Request) => {
    const parsed = new URL(pedido.url)
    const rota = `${pedido.method} ${parsed.pathname}`
    const tipoConteudo = pedido.headers.get('Content-Type')
    let corpo: unknown = null
    let camposMultipart: Record<string, unknown> | null = null

    if (pedido.method !== 'GET' && pedido.method !== 'HEAD') {
      const bruto = (pedido as unknown as { _bodyInit?: unknown })._bodyInit
      const partes = extrairPartes(bruto)
      if (partes) {
        camposMultipart = partes
        corpo = partes
      } else {
        const texto = await pedido.clone().text()
        if (texto) {
          if (tipoConteudo?.includes('multipart/form-data') || texto.includes('Content-Disposition:')) {
            camposMultipart = await lerMultipartDeTexto(texto, tipoConteudo, anexosCapturados)
            corpo = camposMultipart ?? texto
          } else {
            try {
              corpo = JSON.parse(texto)
            } catch {
              corpo = texto
            }
          }
        }
      }
    }

    pedidos.push({
      rota,
      autorizacao: pedido.headers.get('Authorization'),
      corpo,
      url: pedido.url,
      parametros: parsed.searchParams,
      tipoConteudo,
      camposMultipart,
    })

    const responder = rotas[rota]
    if (semRede || !responder) throw new TypeError('Network request failed')
    return responder(pedido)
  })

  return {
    fetch,
    pedidos,
    rotas,
    desligarRede: () => (semRede = true),
    ligarRede: () => (semRede = false),
  }
}

/** Rotas base de um usuário ativo logado sem cargo e sem papel de admin. */
export function rotasBaseFinanceiro(extras: Record<string, Responder> = {}): Record<string, Responder> {
  return {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual({ ...USUARIO_A, admin: false, tem_cargo: false }),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
    'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 0, mais_recente_id: null }),
    'GET /api/v1/aprovacoes/acoes/': () => json(200, { acoes: [] }),
    'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: [] }),
    'GET /api/v1/financeiro/minhas-cobrancas/': paginaDeCobrancas([]),
    ...extras,
  }
}
