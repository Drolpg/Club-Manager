import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { ADMIN, SEM_GOOGLE, simularApi } from './test/api'

const EM = '2026-11-24T10:00:00-03:00'
const BIA = { id: 'u-1', nome: 'Bia Diretora' }
const BASE = {
  'GET /acesso/sessao/': { usuario: { ...ADMIN, tem_cargo: true } },
  'GET /permissoes/minhas/': { cargo: null, setores: [], permissoes: [] },
  'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
  ...SEM_GOOGLE,
}

const ENTRADA = {
  id: 'e-1',
  tipo: 'SEM_DEVEDOR',
  categoria_id: 'c-1',
  categoria_nome: 'Patrocínios',
  saida_id: null,
  valor: '1340.50',
  data: '2026-11-21',
  origem: 'Loja do clube',
  evidencia_texto: '',
  comprovante_disponivel: false,
  comprovante_nome: '',
  registrada_por: BIA,
  situacao: 'VALIDADA',
  decidido_por: null,
  motivo_texto: '',
  decisao_texto: '',
  registrada_em: EM,
  decidido_em: null,
  estorno: null,
  acoes: [],
}

const COBRANCA = {
  id: 'c-1',
  devedor: BIA,
  categoria_id: 'cat',
  categoria_nome: 'Mensalidades',
  descricao: 'Mensalidade dezembro',
  valor: '95.00',
  vencimento: '2026-12-10',
  situacao: 'ATRASADA',
  pix_chave: 'tesouraria@example.com',
  pix_nome_recebedor: 'Clube',
  pix_cidade: 'Exemplo',
  pix_copia_e_cola: '000201',
  qrcode_svg: '<svg viewBox="0 0 1 1"><path d="M0 0h1v1h-1z"/></svg>',
  convocacao: null,
  renegociacao: null,
  parcelas: [],
  estorno: null,
  pagamentos: [],
  questionamentos: [],
  acoes: [],
}

const SAIDA = {
  id: 's-1',
  solicitacao_id: 'sol-1',
  solicitante: BIA,
  categoria_nome: 'Material esportivo',
  setor_nome: 'Esportes',
  descricao: 'Uniformes',
  valor_aprovado: '1850.00',
  valor_aprovado_total: '1850.00',
  total_enviado: '1000.00',
  total_gasto: '640.00',
  total_devolvido_validado: '0.00',
  total_devolvido_pendente: '0.00',
  valor_nao_reembolsado: '0.00',
  situacao: 'RECURSO_ENVIADO',
  em_atraso: true,
  itens: [],
  cotacao: null,
  envios: [],
  prestacoes: [],
  devolucoes: [],
  complementos: [],
  estorno: null,
  acoes: [],
}

const SOLICITACAO = {
  id: 'sol-1',
  tipo: 'teste.generico',
  tipo_nome: 'Gasto',
  tem_valor: true,
  situacao: 'EM_ANALISE',
  solicitante: BIA,
  aprovador_indicado: null,
  numero_da_versao_atual: 1,
  criada_em: EM,
  atualizada_em: EM,
  versoes: [
    {
      numero: 1,
      conteudo: {},
      valor: '1850.00',
      resumo: 'Uniformes',
      autor: BIA,
      justificativa: '',
      criada_em: EM,
      decisao: null,
    },
  ],
  acoes: [],
}

const EVENTO = {
  id: 'v-1',
  titulo: 'Assembleia geral',
  descricao: '',
  inicio: '2026-12-05T19:00:00-03:00',
  local: 'Sede social',
  categoria_id: 'ce',
  categoria_nome: 'Reunião',
  envolve_custo: false,
  situacao: 'PUBLICADO',
  criado_em: EM,
  proponente: BIA,
  solicitacao_do_evento: { id: 'sol-1', situacao: 'APROVADA' },
  orcamento: null,
  presencas: { vou: [], nao_vou: [], sem_resposta: [], minha: null },
  realizacao: null,
  cancelamento: null,
  acoes: ['editar'],
}

afterEach(() => vi.unstubAllGlobals())

async function destaqueDe(caminho: string, rotas: Record<string, unknown>, titulo: string) {
  simularApi({ ...BASE, ...rotas })
  const { container } = render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { level: 1, name: titulo })
  return container.querySelector<HTMLElement>('.ds-destaque')
}

describe('o alto de cada detalhe: situação, valor e contexto no destaque', () => {
  it.each([
    {
      tela: 'cobrança',
      caminho: '/cobrancas/c-1',
      titulo: 'Mensalidade dezembro',
      rotas: { 'GET /financeiro/cobrancas/c-1/': COBRANCA, 'GET /financeiro/cobrancas/c-1/historico/': [] },
      textos: ['Atrasada', 'R$ 95,00', 'Bia Diretora', '10/12/2026'],
    },
    {
      tela: 'entrada',
      caminho: '/entradas/e-1',
      titulo: 'Entrada',
      rotas: { 'GET /financeiro/entradas/e-1/': ENTRADA, 'GET /financeiro/entradas/e-1/historico/': [] },
      textos: ['Validada', 'R$ 1.340,50', 'Loja do clube', '21/11/2026'],
    },
    {
      tela: 'saída',
      caminho: '/saidas/s-1',
      titulo: 'Uniformes',
      rotas: { 'GET /financeiro/saidas/s-1/': SAIDA, 'GET /financeiro/saidas/s-1/historico/': [] },
      textos: ['Recurso enviado', '(Em atraso)', 'R$ 1.850,00', 'R$ 1.000,00', 'R$ 640,00', 'Bia Diretora'],
    },
    {
      tela: 'solicitação',
      caminho: '/solicitacoes/sol-1',
      titulo: 'Uniformes',
      rotas: {
        'GET /aprovacoes/solicitacoes/sol-1/': SOLICITACAO,
        'GET /aprovacoes/solicitacoes/sol-1/historico/': [],
      },
      textos: ['Em análise', 'Gasto', 'R$ 1.850,00', 'Bia Diretora'],
    },
    {
      tela: 'evento',
      caminho: '/eventos/v-1',
      titulo: 'Assembleia geral',
      rotas: {
        'GET /eventos/v-1/': EVENTO,
        'GET /eventos/v-1/historico/': [],
        'GET /aprovacoes/solicitacoes/sol-1/': SOLICITACAO,
      },
      textos: ['Publicado', '05/12/2026 às 19:00', 'Sede social', 'Reunião'],
    },
  ])('$tela', async ({ caminho, titulo, rotas, textos }) => {
    const destaque = await destaqueDe(caminho, rotas, titulo)
    expect(destaque).not.toBeNull()
    for (const texto of textos) expect(destaque).toHaveTextContent(texto)
    expect(within(destaque as HTMLElement).getByText(textos[0])).toHaveClass('ds-selo')
    expect(within(destaque as HTMLElement).getByText('Situação:')).toHaveClass('so-leitor')
    // Cada medida é um termo com a sua definição, e não dois textos soltos.
    expect(destaque?.querySelectorAll('dl dt').length).toBeGreaterThan(0)
    expect(destaque?.querySelectorAll('dl dd').length).toBe(destaque?.querySelectorAll('dl dt').length)
  })

  it('a ação de editar o evento é um botão no alto', async () => {
    await destaqueDe(
      '/eventos/v-1',
      { 'GET /eventos/v-1/': EVENTO, 'GET /eventos/v-1/historico/': [] },
      'Assembleia geral',
    )
    const editar = screen.getByRole('link', { name: 'Editar evento' })
    expect(editar).toHaveAttribute('href', '/eventos/v-1/editar')
    expect(editar).toHaveClass('ds-botao')
  })
})
