import { act, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { ADMIN, SEM_GOOGLE, erro, simularApi } from './test/api'
import { escolherPessoa } from './test/escolherPessoa'
import { segurar } from './test/segurar'

// RF-048, RF-049, RF-050, RF-064, RF-071: dois cliques no mesmo botão gravam uma vez só.

const BIA = { id: 'u-1', nome: 'Bia Diretora' }
const AGORA = '2026-11-20T10:00:00-03:00'
const VAZIA = { itens: [], tem_mais: false }
const COMO_ADMIN = {
  'GET /acesso/sessao/': { usuario: ADMIN },
  'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
  ...SEM_GOOGLE,
}

const COBRANCAS = {
  'GET /financeiro/categorias/?natureza=ENTRADA': [],
  'GET /financeiro/chaves-pix/': [],
  'GET /financeiro/pessoas/?finalidade=devedor': [BIA],
  'GET /financeiro/cobrancas/?limite=20': VAZIA,
}
const RECORRENCIAS = {
  'GET /financeiro/pessoas/?finalidade=devedor': [BIA],
  'GET /financeiro/pessoas/?finalidade=suspensao': [BIA],
  'GET /financeiro/categorias/?natureza=ENTRADA': [],
  'GET /financeiro/recorrencias/': [],
  'GET /financeiro/suspensoes/': [],
}
const ENTRADA = {
  id: 'ent-1',
  categoria_id: 'cat-1',
  categoria_nome: 'Diversos',
  valor: '80.00',
  data: '2026-11-10',
  origem: 'Rifa',
  evidencia_texto: '',
  comprovante_disponivel: false,
  situacao: 'EM_VALIDACAO',
  saida_id: null,
  estorno: null,
  acoes: ['validar'],
}
const ENTRADAS = {
  'GET /financeiro/categorias/?natureza=ENTRADA': [],
  'GET /financeiro/entradas/resumo/': { total: '0.00', quantidade: 0 },
  'GET /financeiro/entradas/?limite=20': { itens: [ENTRADA], tem_mais: false },
  'GET /aprovacoes/motivos/?tipo_de_decisao=financeiro.entrada_validar': [],
}
const DOCUMENTO = {
  id: 'd1',
  tipo: 'DOCUMENTO',
  titulo: 'Estatuto',
  descricao: '',
  categoria: { id: 'c-1', nome: 'Institucional' },
  data_da_reuniao: null,
  enviado_por: BIA,
  situacao: 'VIGENTE',
  versao_atual: 1,
  arquivo: { nome: 'estatuto.pdf', mime: 'application/pdf', tamanho: 1024 },
  criado_em: AGORA,
  versoes: [],
  comunicados: [],
  acoes: ['nova_versao'],
}
const COMUNICADO = {
  id: 'k1',
  tipo: 'COMUNICADO',
  titulo: 'Aviso',
  texto: 'Texto do aviso',
  autor: BIA,
  situacao: 'PUBLICADO',
  fixado: false,
  fixado_em: null,
  publicado_em: AGORA,
  editado: false,
  editado_em: null,
  despublicado: null,
  documentos: [],
  reacoes: { contagem: { CIENTE: 0, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 }, minha: null },
  total_de_comentarios: 0,
  acoes: ['comentar'],
}
const PEDIDO = {
  id: 'p-1',
  tipo: 'MEUS_DADOS',
  tipo_nome: 'Meus dados',
  formato: 'CSV',
  parametros: {},
  situacao: 'FALHOU',
  pedido_em: AGORA,
  concluido_em: null,
  expira_em: null,
  disponivel: false,
  codigo_da_falha: '',
}
const RELATORIOS = {
  'GET /relatorios/tipos/': [
    { codigo: 'MEUS_DADOS', nome: 'Meus dados', formatos: ['CSV'], parametros: 'NENHUM' },
  ],
  'GET /relatorios/pedidos/': { itens: [PEDIDO], tem_mais: false },
}
const CONVITES = {
  'GET /acesso/convites/': [
    { id: 'co-1', situacao: 'ATIVO', gerado_por: BIA, gerado_em: AGORA, expira_em: AGORA },
  ],
}
const EVENTO = {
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
}
const DO_EVENTO = {
  'GET /eventos/ev-1/': EVENTO,
  'GET /eventos/ev-1/historico/': [],
  'GET /aprovacoes/solicitacoes/sol-1/': erro(404, 'NOT_FOUND'),
  'GET /financeiro/referencias-gastos/': {
    categorias_saida: [],
    categorias_entrada: [],
    setores: [],
    aprovadores_gastos: [],
    diretores_ativos: [],
    precisa_indicar_aprovador: false,
    aprovadores_elegiveis: [],
  },
}

interface Caso {
  nome: string
  caminho: string
  rotas: Record<string, unknown>
  envio: string
  botao: string
  /** A ação pede confirmação: o envio sai do botão do diálogo. */
  confirma?: boolean
  /** O formulário e o campo em que a pessoa é escolhida antes do envio. */
  pessoa?: [formulario: string, campo: string]
  /** O botão que abre o formulário, quando ele não está sempre na tela. */
  antes?: string
}

const CASOS: Caso[] = [
  {
    nome: 'cobrança avulsa',
    caminho: '/cobrancas',
    rotas: COBRANCAS,
    envio: '/financeiro/cobrancas/',
    botao: 'Criar cobrança',
    pessoa: ['Nova cobrança avulsa', 'Devedor'],
  },
  {
    nome: 'cobrança em lote',
    caminho: '/cobrancas',
    rotas: COBRANCAS,
    envio: '/financeiro/cobrancas/lote/',
    botao: 'Criar em lote',
    confirma: true,
    pessoa: ['Cobrança em lote', 'caixa'],
  },
  {
    nome: 'entrada',
    caminho: '/entradas',
    rotas: ENTRADAS,
    envio: '/financeiro/entradas/',
    botao: 'Registrar entrada',
  },
  {
    nome: 'decisão da entrada',
    caminho: '/entradas',
    rotas: ENTRADAS,
    envio: '/financeiro/entradas/ent-1/validar/',
    antes: 'Validar',
    botao: 'Confirmar',
  },
  {
    nome: 'recorrência',
    caminho: '/recorrencias',
    rotas: RECORRENCIAS,
    envio: '/financeiro/recorrencias/',
    botao: 'Criar recorrência',
    pessoa: ['Nova recorrência', 'Devedor'],
  },
  {
    nome: 'suspensão',
    caminho: '/recorrencias',
    rotas: RECORRENCIAS,
    envio: '/financeiro/suspensoes/',
    botao: 'Suspender',
    pessoa: ['Nova suspensão', 'Diretor'],
  },
  {
    nome: 'versão de documento',
    caminho: '/documentos/d1',
    rotas: { 'GET /comunicacao/documentos/d1/': DOCUMENTO },
    envio: '/comunicacao/documentos/d1/versoes/',
    botao: 'Enviar nova versão',
  },
  {
    nome: 'comentário',
    caminho: '/feed/k1',
    rotas: {
      'GET /comunicacao/comunicados/k1/': COMUNICADO,
      'GET /comunicacao/comunicados/k1/comentarios/': VAZIA,
    },
    envio: '/comunicacao/comunicados/k1/comentarios/',
    botao: 'Comentar',
  },
  {
    nome: 'reação',
    caminho: '/feed/k1',
    rotas: {
      'GET /comunicacao/comunicados/k1/': { ...COMUNICADO, acoes: ['reagir'] },
      'GET /comunicacao/comunicados/k1/comentarios/': VAZIA,
    },
    envio: '/comunicacao/comunicados/k1/reacao/',
    botao: 'Ciente 0',
  },
  {
    nome: 'pedido de relatório',
    caminho: '/relatorios',
    rotas: RELATORIOS,
    envio: '/relatorios/pedidos/',
    botao: 'Pedir',
  },
  {
    nome: 'pedido repetido de relatório',
    caminho: '/relatorios',
    rotas: RELATORIOS,
    envio: '/relatorios/pedidos/',
    botao: 'Pedir de novo',
  },
  {
    nome: 'convite',
    caminho: '/admin/convites',
    rotas: CONVITES,
    envio: '/acesso/convites/',
    botao: 'Gerar convite',
  },
  {
    nome: 'convite regenerado',
    caminho: '/admin/convites',
    rotas: CONVITES,
    envio: '/acesso/convites/co-1/regenerar/',
    botao: 'Regenerar',
    confirma: true,
  },
  {
    nome: 'convite revogado',
    caminho: '/admin/convites',
    rotas: CONVITES,
    envio: '/acesso/convites/co-1/revogar/',
    botao: 'Revogar',
    confirma: true,
  },
  {
    nome: 'orçamento do evento',
    caminho: '/eventos/ev-1',
    rotas: DO_EVENTO,
    envio: '/eventos/ev-1/orcamento/',
    botao: 'Abrir orçamento',
  },
]

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('clique duplo', () => {
  it.each(CASOS)('$nome: grava uma vez e libera o botão quando a API recusa', async (caso) => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      ...caso.rotas,
      [`POST ${caso.envio}`]: erro(500, 'INTERNAL_ERROR'),
    })
    const { soltar } = segurar(`POST ${caso.envio}`)
    const envios = () => chamadas.filter((c) => c.metodo === 'POST' && c.caminho === caso.envio)
    render(
      <MemoryRouter initialEntries={[caso.caminho]}>
        <App />
      </MemoryRouter>,
    )
    if (caso.antes) {
      const abrir = await screen.findByRole('button', { name: caso.antes })
      act(() => abrir.click())
    }
    if (caso.pessoa) {
      const [nome, campo] = caso.pessoa
      await escolherPessoa(await screen.findByRole('form', { name: nome }), campo, BIA.nome)
    }
    const formulario = caso.nome === 'orçamento do evento' ? { name: caso.botao } : null
    const onde = formulario ? within(await screen.findByRole('form', formulario)) : screen
    const botao = await onde.findByRole('button', { name: caso.botao })
    await waitFor(() => expect(botao).toBeEnabled())

    // Os dois cliques chegam antes de a tela se redesenhar: só desabilitar o botão não bastaria.
    const clicarDuasVezes = (alvo: HTMLElement) =>
      act(async () => {
        alvo.click()
        alvo.click()
      })
    const noDialogo = () => within(screen.getByRole('dialog')).getByRole('button', { name: caso.botao })
    await clicarDuasVezes(botao)
    if (caso.confirma) await clicarDuasVezes(noDialogo())

    expect(envios()).toHaveLength(1)
    expect(botao).toBeDisabled()

    await act(async () => soltar())
    await waitFor(() => expect(botao).toBeEnabled())
    await act(async () => botao.click())
    if (caso.confirma) await act(async () => noDialogo().click())
    expect(envios()).toHaveLength(2)
  })
})
