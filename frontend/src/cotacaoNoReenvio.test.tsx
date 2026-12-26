import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { erro, simularApi, type Chamada } from './test/api'
import { COMO_ADMIN, REFERENCIAS_DE_GASTOS } from './test/dados'

const QUANDO = '2026-11-14T10:00:00-03:00'
const BIA = { id: 'u-1', nome: 'Bia Diretora' }
const CAMPO = 'Nova cotação (PDF ou imagem, opcional)'
const DETALHE = '/aprovacoes/solicitacoes/s-1/'
const COTACOES = '/financeiro/cotacoes/'

function contestada(cotacao: { id: string | null; nome: string }) {
  return {
    id: 's-1',
    tipo: 'financeiro.gasto',
    tipo_nome: 'Gasto',
    tem_valor: true,
    situacao: 'CONTESTADA',
    solicitante: BIA,
    aprovador_indicado: null,
    numero_da_versao_atual: 1,
    criada_em: QUANDO,
    atualizada_em: QUANDO,
    acoes: ['reenviar'],
    versoes: [
      {
        numero: 1,
        conteudo: {
          descricao: 'Viagem',
          categoria_id: 'cat-s1',
          categoria_nome: 'Transporte',
          setor_id: 'set-1',
          setor_nome: 'Logística',
          itens: [{ descricao: 'Van', valor: '100.00' }],
          cotacao_id: cotacao.id,
          cotacao_nome: cotacao.nome,
          saida_origem_id: null,
          evento_id: null,
        },
        valor: '100.00',
        resumo: 'Viagem',
        autor: BIA,
        justificativa: '',
        criada_em: QUANDO,
        decisao: null,
      },
    ],
  }
}

const COM_COTACAO = contestada({ id: 'cot-0', nome: 'antiga.pdf' })
const SEM_COTACAO = contestada({ id: null, nome: '' })
const pdf = (nome: string) => new File(['%PDF-1.4'], nome, { type: 'application/pdf' })
const enviados = (chamadas: Chamada[], caminho: string) =>
  chamadas.filter((c) => c.metodo === 'POST' && c.caminho === caminho).map((c) => c.corpo)
const cotacoesDoReenvio = (chamadas: Chamada[]) =>
  enviados(chamadas, `${DETALHE}reenviar/`).map(
    (corpo) => (corpo as { conteudo: { cotacao_id: string | null } }).conteudo.cotacao_id,
  )

async function abrirReenvio(detalhe: unknown, rotas: Record<string, unknown> = {}) {
  let cotacoes = 0
  const chamadas = simularApi({
    ...COMO_ADMIN,
    [`GET ${DETALHE}`]: detalhe,
    [`GET ${DETALHE}historico/`]: [],
    'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
    [`POST ${COTACOES}`]: () => {
      cotacoes += 1
      return [201, { id: `cot-${cotacoes}`, nome: 'x.pdf' }]
    },
    [`POST ${DETALHE}reenviar/`]: detalhe,
    ...rotas,
  })
  const user = userEvent.setup()
  abrir('/solicitacoes/s-1')
  await user.click(await screen.findByRole('button', { name: 'Reenviar' }))
  const formulario = within(screen.getByRole('form', { name: 'Reenviar' }))
  const confirmar = () => user.click(formulario.getByRole('button', { name: 'Confirmar' }))
  return { chamadas, user, formulario, confirmar }
}

afterEach(() => vi.unstubAllGlobals())

describe('cotação ao reenviar um gasto contestado', () => {
  it('mostra a atual e a mantém se nada for escolhido', async () => {
    const { chamadas, formulario, confirmar } = await abrirReenvio(COM_COTACAO)
    expect(formulario.getByLabelText(CAMPO)).toHaveAccessibleDescription(
      'Cotação atual: antiga.pdf. Se você não escolher outra, ela é mantida.',
    )
    await confirmar()
    await waitFor(() => expect(cotacoesDoReenvio(chamadas)).toEqual(['cot-0']))
    expect(enviados(chamadas, COTACOES)).toHaveLength(0)
  })

  it('troca a cotação pela escolhida', async () => {
    const { chamadas, user, formulario, confirmar } = await abrirReenvio(COM_COTACAO)
    await user.upload(formulario.getByLabelText(CAMPO), pdf('nova.pdf'))
    await confirmar()
    await waitFor(() => expect(cotacoesDoReenvio(chamadas)).toEqual(['cot-1']))
    expect(enviados(chamadas, COTACOES)).toEqual([{ arquivo: 'nova.pdf' }])
  })

  it('anexa a cotação ao pedido que não tinha', async () => {
    const { chamadas, user, formulario, confirmar } = await abrirReenvio(SEM_COTACAO)
    const campo = formulario.getByLabelText('Cotação (PDF ou imagem, opcional)')
    expect(formulario.queryByText(/Cotação atual/)).not.toBeInTheDocument()
    await user.upload(campo, pdf('nova.pdf'))
    await confirmar()
    await waitFor(() => expect(cotacoesDoReenvio(chamadas)).toEqual(['cot-1']))
  })

  it('desistir do arquivo volta à cotação atual', async () => {
    const { chamadas, user, formulario, confirmar } = await abrirReenvio(COM_COTACAO)
    const campo = formulario.getByLabelText(CAMPO)
    await user.upload(campo, pdf('nova.pdf'))
    await user.upload(campo, [])
    await confirmar()
    await waitFor(() => expect(cotacoesDoReenvio(chamadas)).toEqual(['cot-0']))
    expect(enviados(chamadas, COTACOES)).toHaveLength(0)
  })

  it('na nova tentativa, não envia o mesmo arquivo de novo; o trocado, sim', async () => {
    const recusa = erro(400, 'VALIDATION_ERROR', 'x', { cotacao_id: ['Cotação não encontrada.'] })
    const { chamadas, user, formulario, confirmar } = await abrirReenvio(COM_COTACAO, {
      [`POST ${DETALHE}reenviar/`]: recusa,
    })
    const campo = formulario.getByLabelText(CAMPO)
    await user.upload(campo, pdf('nova.pdf'))
    await confirmar()
    expect(await formulario.findByText('Cotação não encontrada.')).toHaveClass('erro-de-campo')
    await confirmar()
    await waitFor(() => expect(cotacoesDoReenvio(chamadas)).toEqual(['cot-1', 'cot-1']))
    expect(enviados(chamadas, COTACOES)).toHaveLength(1)

    await user.upload(campo, pdf('outra.pdf'))
    await confirmar()
    await waitFor(() => expect(cotacoesDoReenvio(chamadas)).toEqual(['cot-1', 'cot-1', 'cot-2']))
  })

  it('se a cotação não sobe, o pedido não é reenviado', async () => {
    const { chamadas, user, formulario, confirmar } = await abrirReenvio(COM_COTACAO, {
      [`POST ${COTACOES}`]: erro(400, 'ARQUIVO_INVALIDO', 'Arquivo inválido.'),
    })
    await user.upload(formulario.getByLabelText(CAMPO), pdf('nova.pdf'))
    await confirmar()
    expect(await formulario.findByRole('alert')).toBeInTheDocument()
    expect(cotacoesDoReenvio(chamadas)).toEqual([])
  })
})
