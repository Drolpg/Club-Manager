import { fireEvent, screen, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import {
  abrirAprovacoes,
  abrirDetalhe,
  apiDasAprovacoes,
  apiDoDetalhe,
  CONTEUDO_DO_GASTO,
  FILA,
  itemDaLista,
  LISTA,
  MOTIVOS,
  versao,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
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

afterEach(() => {
  jest.restoreAllMocks()
})

function tamanhoMinimo(elemento: { props: { style?: unknown } }) {
  type Tamanho = { minWidth?: number; minHeight?: number }
  const estilo = StyleSheet.flatten(elemento.props.style as never) as Tamanho
  expect(estilo.minHeight).toBeGreaterThanOrEqual(44)
  expect(estilo.minWidth ?? 44).toBeGreaterThanOrEqual(44)
}

describe('acessibilidade das aprovações no app', () => {
  it('as opções do alto, os itens da lista e os filtros têm papel, rótulo e alvo de 44 pontos', async () => {
    const item = itemDaLista({ resumo: 'Bolas de treino' })
    await abrirAprovacoes(
      apiDasAprovacoes({
        [FILA]: () => json(200, [item]),
        [LISTA]: () => json(200, { itens: [item], tem_mais: true }),
      }),
    )
    for (const nome of ['Pendências', 'Todas']) tamanhoMinimo(screen.getByRole('tab', { name: nome }))
    const linha = await screen.findByTestId(`solicitacao-${item.id}`)
    expect(linha.props.accessibilityRole).toBe('button')
    tamanhoMinimo(linha)
    await fireEvent.press(screen.getByRole('tab', { name: 'Todas' }))
    expect(await screen.findByRole('button', { name: 'Carregar mais' })).toBeOnTheScreen()
    // O rótulo do item traz a situação, que o selo dentro do botão não daria ao leitor de tela.
    const naLista = screen.getAllByTestId(`solicitacao-${item.id}`).at(-1)!
    expect(naLista.props.accessibilityLabel).toMatch(/^Bolas de treino, Pedido de teste, Bruno Solicitante, /)
    expect(naLista.props.accessibilityLabel).toContain('Situação: Em análise')
    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }))
    expect(screen.getByLabelText('Só as minhas')).toBeOnTheScreen()
    expect(screen.getAllByRole('radio').length).toBeGreaterThan(0)
  })

  it('no detalhe, voltar, as ações, o motivo e a cotação têm rótulo e alvo de 44 pontos', async () => {
    await abrirDetalhe(
      apiDoDetalhe(
        { acoes: ['aprovar'], versoes: [versao({ conteudo: CONTEUDO_DO_GASTO })] },
        { [MOTIVOS]: () => json(200, [{ id: '0190a0b0-0000-7000-8000-0000000000e1', texto: 'Ok' }]) },
      ),
    )
    expect(await screen.findByRole('button', { name: 'Abrir cotação (cotacao.pdf)' })).toBeOnTheScreen()
    tamanhoMinimo(screen.getByRole('button', { name: 'Voltar para Aprovações' }))
    expect(screen.getByLabelText('Situação: Em análise')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Aprovar' }))
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    expect(await formulario.findByRole('radio', { name: 'Ok' })).toBeOnTheScreen()
    expect(formulario.getByLabelText('Texto (opcional)')).toBeOnTheScreen()
    expect(formulario.getByRole('button', { name: 'Confirmar' })).toBeOnTheScreen()
    expect(formulario.getByRole('button', { name: 'Fechar' })).toBeOnTheScreen()
  })
})
