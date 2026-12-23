// Dados simulados que mais de um arquivo de teste usa. Datas fixas: nenhum teste depende do dia em que roda.
import { ADMIN, SEM_GOOGLE } from './api'

export const BIA = { id: 'u-1', nome: 'Bia Diretora' }
export const AGORA = '2026-11-20T10:00:00-03:00'
export const VAZIA = { itens: [], tem_mais: false }

export const COMO_ADMIN = {
  'GET /acesso/sessao/': { usuario: ADMIN },
  'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
  ...SEM_GOOGLE,
}

/** A caixa do sino com um aviso só, que leva ao caminho dado. */
export function avisoPara(caminho: string) {
  const aviso = {
    id: 'n-1',
    tipo: 'teste.fato',
    pede_acao: false,
    titulo: 'Aviso do sino',
    texto: 'Abra o item',
    caminho,
    criada_em: AGORA,
    lida_em: null,
  }
  return {
    'GET /notificacoes/?limite=20': { itens: [aviso], tem_mais: false },
    'POST /notificacoes/n-1/ler/': { ...aviso, lida_em: AGORA },
  }
}

export const MENSALIDADE = {
  id: 'cat-1',
  nome: 'Mensalidade',
  natureza: 'ENTRADA',
  ativa: true,
  criada_em: AGORA,
}

export function cobranca(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    devedor: BIA,
    categoria_id: 'cat-1',
    categoria_nome: 'Mensalidade',
    descricao: `Mensalidade ${id}`,
    valor: '150.00',
    vencimento: '2026-12-10',
    situacao: 'ABERTA',
    tem_questionamento_aberto: false,
    tem_convocacao_aberta: false,
    recorrencia_id: null,
    competencia: '',
    cobranca_origem_id: null,
    criada_em: AGORA,
    ...extra,
  }
}

export function detalheDaCobranca(id: string, extra: Record<string, unknown> = {}) {
  return {
    ...cobranca(id),
    limite_de_inadimplencia: 30,
    chave_pix_id: 'pix-1',
    pix_chave: 'pix@clube.org.br',
    pix_nome_recebedor: 'CLUBE ATLETICO',
    pix_cidade: 'SAO PAULO',
    pix_copia_e_cola: '000201',
    qrcode_svg: '<svg viewBox="0 0 1 1"></svg>',
    pausada_por_questionamento_em: null,
    dias_pausados_inadimplencia: 0,
    isencao: null,
    cancelamento: null,
    perdao: null,
    paga_em: null,
    encerrada_em: null,
    atualizada_em: AGORA,
    pagamentos: [],
    questionamentos: [],
    convocacao: null,
    renegociacao: null,
    estorno: null,
    parcelas: [],
    acoes: [],
    ...extra,
  }
}

export const REFERENCIAS_DE_GASTOS = {
  categorias_saida: [{ id: 'cat-s1', nome: 'Transporte' }],
  categorias_entrada: [],
  setores: [{ id: 'set-1', nome: 'Logística' }],
  aprovadores_gastos: [],
  diretores_ativos: [BIA],
  precisa_indicar_aprovador: false,
  aprovadores_elegiveis: [],
}

export function saida(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    solicitacao_id: `sol-${id}`,
    versao_aprovada: 1,
    solicitante: BIA,
    categoria_id: 'cat-s1',
    categoria_nome: 'Transporte',
    setor_id: 'set-1',
    setor_nome: 'Logística',
    evento_id: null,
    descricao: `Fretamento ${id}`,
    valor_aprovado: '500.00',
    valor_aprovado_total: '500.00',
    total_enviado: '0.00',
    total_gasto: null,
    total_devolvido_validado: '0.00',
    total_devolvido_pendente: '0.00',
    valor_nao_reembolsado: '0.00',
    situacao: 'AGUARDANDO_ENVIO',
    em_atraso: false,
    tem_complemento_aprovado_para_enviar: false,
    tem_complemento_em_andamento: false,
    primeiro_envio_em: null,
    criada_em: AGORA,
    atualizada_em: AGORA,
    ...extra,
  }
}

export function detalheDaSaida(id: string, extra: Record<string, unknown> = {}) {
  return {
    ...saida(id),
    itens: [{ descricao: 'Ônibus', valor: '500.00' }],
    liquidacao_justificativa: '',
    liquidada_por: null,
    liquidada_em: null,
    cancelada_em: null,
    cotacao: null,
    envios: [],
    prestacoes: [],
    devolucoes: [],
    complementos: [],
    estorno: null,
    acoes: [],
    ...extra,
  }
}

export function recorrencia(extra: Record<string, unknown> = {}) {
  return {
    id: 'rec-1',
    devedor: BIA,
    categoria_id: 'cat-1',
    categoria_nome: 'Mensalidade',
    descricao: 'Mensalidade padrão',
    valor: '100.00',
    periodicidade: 'MENSAL',
    dia_vencimento: 10,
    mes_vencimento: null,
    antecedencia_dias: 5,
    limite_de_inadimplencia: 30,
    chave_pix_id: 'pix-1',
    ativa: true,
    a_partir_de: '2026-11-01',
    criada_em: AGORA,
    ...extra,
  }
}

export function evento(extra: Record<string, unknown> = {}) {
  return {
    id: 'ev-1',
    titulo: 'Jogo',
    inicio: AGORA,
    local: 'Campo',
    categoria_nome: 'Jogo',
    categoria_id: 'cat-1',
    situacao: 'EM_APROVACAO',
    descricao: '',
    envolve_custo: true,
    criado_em: AGORA,
    proponente: BIA,
    solicitacao_do_evento: { id: 'sol-1', situacao: 'EM_ANALISE' },
    orcamento: null,
    presencas: { vou: [], nao_vou: [], sem_resposta: [], minha: null },
    realizacao: null,
    cancelamento: null,
    acoes: ['vincular_orcamento'],
    ...extra,
  }
}
