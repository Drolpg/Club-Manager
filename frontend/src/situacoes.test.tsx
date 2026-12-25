import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from './App'
import {
  ESTADO_DO_LANCAMENTO,
  SITUACAO_DA_COBRANCA,
  SITUACAO_DA_ENTRADA,
  SITUACAO_DA_SAIDA,
  SITUACAO_DA_SOLICITACAO,
  SITUACAO_DO_CONVITE,
  SITUACAO_DO_EVENTO,
  SITUACAO_DO_PAGAMENTO,
  SITUACAO_DO_PEDIDO_DE_RELATORIO,
} from './mensagens'
import { tomDaSituacao } from './situacoes'
import { DIRETOR, SEM_GOOGLE, erro, simularApi } from './test/api'

const SESSAO = {
  'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
  'GET /permissoes/minhas/': {
    cargo: { id: 'ca-1', nome: 'Diretor', ativo: true },
    setores: [],
    permissoes: [],
  },
  'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
  ...SEM_GOOGLE,
}

function abrir(caminho: string) {
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

/** Os códigos com nome na tela que ficam sem cor: nada a fazer e nada errado. */
const NEUTROS = [
  'ABERTA',
  'EM_ABERTO',
  'EM_EXECUCAO',
  'ENCERRADA',
  'ENCERRADO_SEM_VALOR',
  'ISENTA',
  'PERDOADA',
  'RENEGOCIADA',
  'USADO',
]

describe('cor das situações', () => {
  it.each([
    ['ok', ['REALIZADO', 'PAGA', 'VALIDADA', 'LIQUIDADA', 'APROVADA', 'PUBLICADO']],
    ['aviso', ['EM_ANALISE', 'EM_VALIDACAO', 'EM_APROVACAO', 'EM_CONFERENCIA', 'RECURSO_ENVIADO']],
    ['erro', ['ATRASADA', 'RECUSADA', 'REJEITADA', 'CANCELADA', 'ESTORNADO']],
    ['marca', ['AGUARDANDO_ENVIO']],
    ['neutro', NEUTROS],
  ])('%s', (tom, codigos) => {
    expect(codigos.map(tomDaSituacao)).toEqual(codigos.map(() => tom))
  })

  it('todo código com nome na tela tem cor escolhida', () => {
    const codigos = [
      ESTADO_DO_LANCAMENTO,
      SITUACAO_DA_COBRANCA,
      SITUACAO_DA_ENTRADA,
      SITUACAO_DA_SAIDA,
      SITUACAO_DA_SOLICITACAO,
      SITUACAO_DO_CONVITE,
      SITUACAO_DO_EVENTO,
      SITUACAO_DO_PAGAMENTO,
      SITUACAO_DO_PEDIDO_DE_RELATORIO,
    ].flatMap((mapa) => Object.keys(mapa))
    const semCor = codigos.filter((codigo) => tomDaSituacao(codigo) === 'neutro')
    expect([...new Set(semCor)].sort()).toEqual(NEUTROS)
  })

  it('o lançamento realizado aparece em verde', async () => {
    simularApi({
      ...SESSAO,
      'GET /financeiro/categorias/?todas=1': [],
      'GET /financeiro/lancamentos/': {
        itens: [
          {
            tipo: 'ENTRADA',
            id: 'en-1',
            subtipo: 'SEM_DEVEDOR',
            data_referencia: '2026-11-10',
            descricao: 'Patrocínio',
            categoria: { id: 'cat-1', nome: 'Patrocínio' },
            contraparte: 'Loja',
            valor: '1000.00',
            valor_realizado: null,
            estado: 'REALIZADO',
            situacao: 'VALIDADA',
            realizado_em: null,
            original: null,
          },
        ],
        tem_mais: false,
      },
    })
    abrir('/lancamentos')
    const tabela = await screen.findByRole('table')
    expect(within(tabela).getByText('Realizado')).toHaveClass('ds-selo--ok')
  })

  it('o evento realizado aparece em verde no detalhe', async () => {
    simularApi({
      ...SESSAO,
      'GET /eventos/ev-1/': {
        id: 'ev-1',
        titulo: 'Amistoso',
        descricao: '',
        inicio: '2026-11-12T19:30:00-03:00',
        local: 'Campo',
        categoria_id: 'cat-1',
        categoria_nome: 'Jogo',
        envolve_custo: false,
        situacao: 'REALIZADO',
        criado_em: '2026-11-01T10:00:00-03:00',
        proponente: { id: 'u-1', nome: 'Bia Diretora' },
        solicitacao_do_evento: { id: 'sol-1', situacao: 'ENCERRADA' },
        orcamento: null,
        presencas: { vou: [], nao_vou: [], sem_resposta: [], minha: null },
        realizacao: null,
        cancelamento: null,
        acoes: [],
      },
      'GET /eventos/ev-1/historico/': [],
      'GET /aprovacoes/solicitacoes/sol-1/': erro(404, 'NOT_FOUND'),
    })
    abrir('/eventos/ev-1')
    expect(await screen.findByText('Realizado')).toHaveClass('ds-selo--ok')
  })
})
