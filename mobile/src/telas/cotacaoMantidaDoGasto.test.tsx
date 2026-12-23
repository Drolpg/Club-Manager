import { fireEvent, screen } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirDetalhe, apiDoDetalhe, CONTEUDO_DO_GASTO, versao } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { referenciasDoGasto } from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

async function abrirComCotacao(nome: string, acao: 'reenviar' | 'editar') {
  const conteudo = { ...CONTEUDO_DO_GASTO, cotacao_nome: nome }
  const falsa = apiDoDetalhe(
    {
      situacao: acao === 'editar' ? 'APROVADA' : 'CONTESTADA',
      tipo_nome: 'Solicitação de gasto',
      versoes: [versao({ conteudo, resumo: 'Bolas de treino' })],
      acoes: [acao],
    },
    { 'GET /api/v1/financeiro/referencias-gastos/': () => json(200, referenciasDoGasto()) },
  )
  await abrirDetalhe(falsa)
  await fireEvent.press(
    await screen.findByRole('button', { name: acao === 'editar' ? 'Editar' : 'Reenviar' }),
  )
  await screen.findByLabelText('Descrição do item 1')
}

describe('nome da cotação mantida ao reenviar ou editar o gasto', () => {
  it.each([
    ['reenviar', '3f2b8c1a-9d4e-4f7a-b2c6-5e8d1a0f9b34.pdf'],
    ['editar', '3f2b8c1a-9d4e-4f7a-b2c6-5e8d1a0f9b34.jpg'],
    ['reenviar', '9f86d081884c7d659a2feaa0c55ad015.jpg'],
  ] as const)('ao %s, o nome gerado "%s" não aparece', async (acao, nome) => {
    await abrirComCotacao(nome, acao)

    expect(screen.getByText('Cotação mantida')).toBeOnTheScreen()
    expect(screen.queryByText(new RegExp(nome.split('.')[0] ?? nome))).toBeNull()
  })

  it('sem nome gravado, a linha continua dizendo que a cotação é mantida', async () => {
    await abrirComCotacao('', 'reenviar')

    expect(screen.getByText('Cotação mantida')).toBeOnTheScreen()
  })

  it('o nome legível continua no texto', async () => {
    await abrirComCotacao('orcamento das bolas.pdf', 'editar')

    expect(screen.getByText('Cotação mantida: orcamento das bolas.pdf')).toBeOnTheScreen()
  })
})
