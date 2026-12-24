// Fábricas e rotas falsas do painel do "Início". Datas fixas em dezembro de 2026, no fuso do clube.
import type { components } from '@/api/esquema'

import { json, type Responder } from './apiFalsa'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from './financeiroFalso'

type Completo = components['schemas']['DashboardCompleto']
type Basico = components['schemas']['DashboardBasico']
type MinhasCobrancas = components['schemas']['MinhasCobrancas']
type Perfil = components['schemas']['Perfil']
type Cobranca = components['schemas']['Cobranca']
type Evento = components['schemas']['Evento']
type MeuAcesso = components['schemas']['DetalheDoUsuario']

export const PAINEL = 'GET /api/v1/relatorios/dashboard/'
export const ACOES_DE_EVENTOS = 'GET /api/v1/eventos/acoes/'
export const ACOES_DE_COMUNICACAO = 'GET /api/v1/comunicacao/acoes/'
export const ACOES_DE_APROVACOES = 'GET /api/v1/aprovacoes/acoes/'
export const ACOES_DO_FINANCEIRO = 'GET /api/v1/financeiro/acoes/'

export const PERFIL = 'GET /api/v1/relatorios/perfil/'
export const COBRANCAS_DO_PERFIL = 'GET /api/v1/relatorios/perfil/cobrancas/'
export const EVENTOS_DO_PERFIL = 'GET /api/v1/relatorios/perfil/eventos/'
export const MEU_ACESSO = 'GET /api/v1/permissoes/minhas/'

export const ID_DO_EVENTO_DO_PAINEL = '0c9e4f2a-0000-4000-8000-0000000000e1'
export const ID_DO_COMUNICADO_DO_PAINEL = '0c9e4f2a-0000-4000-8000-0000000000e2'
export const ID_DA_PROXIMA_COBRANCA = '0c9e4f2a-0000-4000-8000-0000000000e3'

export function minhasCobrancas(parcial: Partial<MinhasCobrancas> = {}): MinhasCobrancas {
  return {
    em_aberto: { quantidade: 2, total: '130.00' },
    atrasadas: { quantidade: 1, total: '45.00' },
    em_validacao: { quantidade: 3, total: '60.00' },
    proxima: {
      id: ID_DA_PROXIMA_COBRANCA,
      descricao: 'Mensalidade de dezembro',
      valor: '30.00',
      vencimento: '2026-12-31',
    },
    ...parcial,
  }
}

export function doMes(parcial: Partial<Completo['do_mes']> = {}): Completo['do_mes'] {
  return {
    entradas: '450.50',
    saidas: '120.00',
    resultado: '330.50',
    saldo_acumulado: '430.50',
    a_receber: { quantidade: 2, total: '150.00' },
    proporcao: { entradas: 790, saidas: 210 },
    ...parcial,
  }
}

export function doDia(parcial: Partial<Completo['hoje']> = {}): Completo['hoje'] {
  return {
    data: '2026-12-19',
    comprometido: '70.00',
    saldo_livre: '360.50',
    saldo_acumulado: '430.50',
    proporcao: { saldo_livre: 837, comprometido: 163 },
    pendencias_de_validacao: {
      pagamentos: { quantidade: 1, total: '10.00' },
      entradas: { quantidade: 2, total: '20.00' },
    },
    pendencias_de_aprovacao: {
      minha_fila: 4,
      por_tipo: [
        { tipo: 'gasto', nome: 'Gasto', quantidade: 5 },
        { tipo: 'evento', nome: 'Evento', quantidade: 1 },
      ],
    },
    prestacoes_pendentes: { aguardando: 3, em_atraso: 1, em_conferencia: 2 },
    inadimplencia: { cobrancas: 6, devedores: 2, total: '55.00' },
    ...parcial,
  }
}

export function painelCompleto(parcial: Partial<Completo> = {}): Completo {
  return {
    tipo: 'COMPLETO',
    mes: '2026-12',
    meses: { de: '2026-10', ate: '2026-12' },
    do_mes: doMes(),
    hoje: doDia(),
    proximos_eventos: [
      {
        id: ID_DO_EVENTO_DO_PAINEL,
        titulo: 'Festa de <b>fim</b> de ano',
        inicio: '2026-12-28T19:30:00-03:00',
        categoria_nome: 'Social',
      },
    ],
    ultimos_comunicados: [
      {
        id: ID_DO_COMUNICADO_DO_PAINEL,
        tipo: 'COMUNICADO',
        titulo: 'Aviso da diretoria',
        publicado_em: '2026-12-10T08:05:00-03:00',
        fixado: true,
      },
    ],
    minhas_cobrancas: minhasCobrancas(),
    ...parcial,
  }
}

export function painelBasico(parcial: Partial<Basico> = {}): Basico {
  return {
    tipo: 'BASICO',
    classificacao_pendente: true,
    minhas_cobrancas: minhasCobrancas(),
    notificacoes_nao_lidas: 5,
    ...parcial,
  }
}

/** Um painel por mês pedido (sem `mes`, o corrente) e o registro dos meses pedidos. */
export function painelPorMes(corrente: Completo, outros: Record<string, Completo | Responder> = {}) {
  const pedidos: (string | null)[] = []
  const responder: Responder = (pedido) => {
    const mes = new URL(pedido.url).searchParams.get('mes')
    pedidos.push(mes)
    const escolhido = mes === null ? corrente : (outros[mes] ?? corrente)
    return typeof escolhido === 'function' ? escolhido(pedido) : json(200, escolhido)
  }
  return { pedidos, responder }
}

/** Rotas do painel sobre as rotas base de um usuário logado. */
export function apiDoPainel(
  painel: Completo | Basico | Responder = painelCompleto(),
  extras: Record<string, Responder> = {},
) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      [PAINEL]: typeof painel === 'function' ? painel : () => json(200, painel),
      [ACOES_DE_EVENTOS]: () => json(200, { acoes: [] }),
      [ACOES_DE_COMUNICACAO]: () => json(200, { acoes: [] }),
      ...extras,
    }),
  )
}

export function comAcoes(...acoes: string[]): Responder {
  return () => json(200, { acoes })
}

export function dadosDoPerfil(parcial: Partial<Perfil['dados']> = {}): Perfil['dados'] {
  return {
    id: '0190a0b0-0000-7000-8000-0000000000a1',
    nome: 'Nome Só do Perfil',
    nome_de_usuario: 'usuario-so-do-perfil',
    email: 'so-do-perfil@example.org',
    telefone: '11900000000',
    ativo: true,
    admin: true,
    cadastrado_em: '2026-10-05T14:30:12.345678-03:00',
    cargo: 'Tesouraria',
    setores: ['Base', 'Eventos'],
    ...parcial,
  }
}

export function perfil(parcial: Partial<Perfil> = {}): Perfil {
  return {
    dados: dadosDoPerfil(),
    cobrancas: { itens: [], tem_mais: false },
    eventos: { itens: [], tem_mais: false },
    notificacoes: { nao_lidas: 3 },
    ...parcial,
  }
}

export function meuAcesso(...nomes: string[]): MeuAcesso {
  return {
    cargo: null,
    setores: [],
    permissoes: nomes.map((nome, indice) => ({ codigo: `codigo.oculto_${indice}`, nome, origens: [] })),
  }
}

/** As rotas do perfil próprio sobre as rotas do painel. */
export function apiDoPerfil(extras: Record<string, Responder> = {}) {
  return apiDoPainel(painelCompleto(), {
    [PERFIL]: () => json(200, perfil()),
    [MEU_ACESSO]: () => json(200, meuAcesso('Aprovar gastos')),
    ...extras,
  })
}

export function idNumerado(numero: number): string {
  return `0c9e4f2a-0000-4000-8000-${String(numero).padStart(12, '0')}`
}

export function cobrancaDoPerfil(numero: number, parcial: Partial<Cobranca> = {}): Cobranca {
  return {
    id: idNumerado(numero),
    descricao: `Mensalidade ${numero}`,
    categoria_nome: 'Mensalidade',
    valor: '30.00',
    vencimento: '2026-12-10',
    situacao: 'ABERTA',
    pagamentos: [],
    ...parcial,
  }
}

export function eventoDoPerfil(numero: number, parcial: Partial<Evento> = {}): Evento {
  return {
    id: idNumerado(100 + numero),
    titulo: `Evento ${numero}`,
    inicio: '2026-12-28T19:30:00-03:00',
    local: 'Sede',
    categoria_nome: 'Social',
    situacao: 'PUBLICADO',
    papel: 'PROPONENTE',
    resposta: null,
    ...parcial,
  }
}

/** Responde uma página seguinte e guarda a query de cada pedido. */
export function paginaSeguinte(itens: unknown[], temMais = false) {
  const consultas: string[] = []
  const responder: Responder = (pedido) => {
    consultas.push(new URL(pedido.url).search)
    return json(200, { itens, tem_mais: temMais })
  }
  return { consultas, responder }
}
