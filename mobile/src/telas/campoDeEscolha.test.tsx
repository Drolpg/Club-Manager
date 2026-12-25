import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { DeviceEventEmitter, StyleSheet } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { GASTOS, REFERENCIAS, referenciasDoGasto, rotasDoFormulario } from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock('expo-document-picker', () => jest.requireActual('@/test/comprovantesFalsos').documentPickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  mockEscala = 1
})

const varias = (nome: string, quantas: number) =>
  Array.from({ length: quantas }, (_, indice) => ({
    id: `0190d000-0000-7000-8000-${nome.length}0000000${String(indice + 1).padStart(4, '0')}`,
    nome: `${nome} ${indice + 1}`,
  }))
const CATEGORIAS = varias('Categoria', 5)

type Elemento = { props: { style?: unknown } }
const estilo = (elemento: Elemento) =>
  StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>

async function abrir(setores = varias('Setor', 5), extras: Record<string, Responder> = {}) {
  const api = apiFinanceiroFalsa(
    rotasBaseFinanceiro(
      rotasDoFormulario({
        [REFERENCIAS]: () => json(200, referenciasDoGasto({ categorias_saida: CATEGORIAS, setores })),
        ...extras,
      }),
    ),
  )
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/gasto/novo'))
  await screen.findByRole('header', { name: 'Setor' })
  return api
}

const campo = (nome: string) => screen.getByRole('button', { name: nome })
const opcao = (nome: string) => screen.queryByRole('radio', { name: nome })
const voltarDoAndroid = () => act(async () => void DeviceEventEmitter.emit('hardwareBackPress'))

describe('a escolha entre muitas opções em "Pedir gasto" (RF-073, RNF-21)', () => {
  it('mostra só o escolhido: abre ao tocar, a pessoa escolhe, e a lista fecha', async () => {
    const api = await abrir()
    expect(opcao('Categoria 1')).toBeNull()
    expect(campo('Categoria de saída, Escolha…')).toHaveProp('accessibilityState', { expanded: false })

    await fireEvent.press(campo('Categoria de saída, Escolha…'))
    expect(campo('Categoria de saída, Escolha…')).toHaveProp('accessibilityState', { expanded: true })
    expect(opcao('Setor 1')).toBeNull()
    await fireEvent.press(opcao('Categoria 3')!)

    expect(campo('Categoria de saída, Categoria 3')).toHaveProp('accessibilityState', { expanded: false })
    expect(opcao('Categoria 3')).toBeNull()
    await fireEvent.press(campo('Setor, Escolha…'))
    await fireEvent.press(opcao('Setor 5')!)
    await fireEvent.press(screen.getByTestId('gasto-enviar'))
    await waitFor(() =>
      expect(api.pedidos.find((pedido) => pedido.rota === GASTOS)?.corpo).toMatchObject({
        categoria_id: CATEGORIAS[2]!.id,
      }),
    )
  })

  it('fechar sem escolher mantém o que já estava', async () => {
    await abrir()
    await fireEvent.press(campo('Categoria de saída, Escolha…'))
    await fireEvent.press(opcao('Categoria 3')!)
    await fireEvent.press(campo('Categoria de saída, Categoria 3'))
    expect(opcao('Categoria 3')).toBeChecked()
    await fireEvent.press(campo('Categoria de saída, Categoria 3'))
    expect(opcao('Categoria 3')).toBeNull()
    expect(campo('Categoria de saída, Categoria 3')).toBeOnTheScreen()
  })

  it('o voltar do Android fecha só a lista; com ela fechada, pergunta antes de descartar', async () => {
    await abrir()
    await fireEvent.changeText(screen.getByTestId('gasto-descricao'), 'Bolas')
    await fireEvent.press(campo('Categoria de saída, Escolha…'))
    await voltarDoAndroid()

    expect(opcao('Categoria 1')).toBeNull()
    expect(screen.getByTestId('gasto-descricao').props.value).toBe('Bolas')
    await voltarDoAndroid()
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    expect(screen.queryByTestId('gasto-descricao')).toBeNull()
  })

  it('com outra tela por cima, a lista aberta embaixo não segura o voltar', async () => {
    await abrir()
    await fireEvent.press(campo('Categoria de saída, Escolha…'))
    await act(async () => router.push('/aparelhos'))
    await screen.findByTestId('aparelhos-voltar')
    await voltarDoAndroid()
    expect(screen.queryByTestId('aparelhos-voltar')).toBeNull()
    expect(opcao('Categoria 1')).toBeOnTheScreen()
  })

  it('o erro da API fica no campo, fechado', async () => {
    const erro = 'Escolha uma categoria de saída.'
    await abrir(undefined, { [GASTOS]: erroDaApi(400, 'VALIDATION_ERROR', 'x', { categoria_id: [erro] }) })
    const antes = estilo(campo('Categoria de saída, Escolha…')).borderColor
    await fireEvent.press(screen.getByTestId('gasto-enviar'))

    expect(await screen.findByText(erro)).toBeOnTheScreen()
    expect(estilo(campo('Categoria de saída, Escolha…')).borderColor).not.toBe(antes)
    expect(estilo(campo('Setor, Escolha…')).borderColor).toBe(antes)
  })

  it.each([1, 2])('o campo e as opções têm alvo de 48, sem cortar o texto, na letra a %s', async (escala) => {
    mockEscala = escala
    await abrir()
    const fechado = campo('Setor, Escolha…')
    expect(estilo(fechado).minHeight).toBeGreaterThanOrEqual(48)
    expect(estilo(fechado).height).toBeUndefined()
    await fireEvent.press(fechado)
    expect(estilo(opcao('Setor 4')!).minHeight).toBeGreaterThanOrEqual(48)
    expect(estilo(opcao('Setor 4')!).height).toBeUndefined()
    expect(screen.getByText('Setor 4').props.numberOfLines).toBeUndefined()
  })

  it('até quatro opções, a lista continua aberta', async () => {
    await abrir(varias('Setor', 4))
    expect(opcao('Setor 4')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: /^Setor/ })).toBeNull()
    expect(opcao('Categoria 1')).toBeNull()
  })
})
