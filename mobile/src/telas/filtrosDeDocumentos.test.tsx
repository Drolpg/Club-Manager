import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDeDocumentos,
  documentoDaLista,
  ID_DA_CATEGORIA_FINANCEIRA,
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
} from '@/test/documentosFalsos'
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

function listas(falsa: ReturnType<typeof apiDeDocumentos>) {
  return falsa.pedidos.filter((p) => p.rota === LISTA_DE_DOCUMENTOS)
}

async function abrirComFiltros() {
  const falsa = apiDeDocumentos(['ver_documentos'], {
    [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()]),
  })
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
  await screen.findByText('Estatuto do clube')
  await fireEvent.press(screen.getByTestId('documentos-filtros'))
  return falsa
}

describe('filtros da lista de documentos (RF-167, RF-098)', () => {
  it('filtra por categoria ativa, tipo e arquivados com os parâmetros certos', async () => {
    const falsa = await abrirComFiltros()
    expect(listas(falsa)[0]?.parametros.has('arquivados')).toBe(false)

    const financeiro = `documentos-filtro-categoria-${ID_DA_CATEGORIA_FINANCEIRA}`
    await fireEvent.press(await screen.findByTestId(financeiro))
    await waitFor(() =>
      expect(listas(falsa).at(-1)?.parametros.get('categoria_id')).toBe(ID_DA_CATEGORIA_FINANCEIRA),
    )
    await fireEvent.press(screen.getByTestId('documentos-filtro-tipo-ATA'))
    await waitFor(() => expect(listas(falsa).at(-1)?.parametros.get('tipo')).toBe('ATA'))
    await fireEvent.press(screen.getByTestId('documentos-filtro-arquivados'))

    await waitFor(() => expect(listas(falsa).at(-1)?.parametros.get('arquivados')).toBe('true'))
    const ultima = listas(falsa).at(-1)?.parametros
    expect(ultima?.get('categoria_id')).toBe(ID_DA_CATEGORIA_FINANCEIRA)
    expect(ultima?.get('tipo')).toBe('ATA')
  })

  it('o título só consulta depois da pausa na digitação', async () => {
    const falsa = await abrirComFiltros()
    const antes = listas(falsa).length

    await fireEvent.changeText(screen.getByLabelText('Buscar por título'), 'Est')
    await fireEvent.changeText(screen.getByLabelText('Buscar por título'), 'Estatuto')

    expect(listas(falsa)).toHaveLength(antes)
    await waitFor(() => expect(listas(falsa).at(-1)?.parametros.get('titulo')).toBe('Estatuto'))
    expect(listas(falsa).some((p) => p.parametros.get('titulo') === 'Est')).toBe(false)
  })

  it('só mostra as categorias ativas que as referências devolvem', async () => {
    await abrirComFiltros()

    expect(await screen.findByRole('radio', { name: 'Institucional' })).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Financeiro' })).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Todas' })).toBeOnTheScreen()
  })

  it('conta os filtros ativos e limpa tudo', async () => {
    const falsa = await abrirComFiltros()
    await fireEvent.press(screen.getByTestId('documentos-filtro-tipo-ATA'))
    await fireEvent.press(screen.getByTestId('documentos-filtro-arquivados'))
    expect(await screen.findByRole('button', { name: 'Filtros (2)' })).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId('documentos-limpar-filtros'))

    expect(await screen.findByRole('button', { name: 'Filtros' })).toBeOnTheScreen()
    await waitFor(() => {
      const ultima = listas(falsa).at(-1)?.parametros
      expect(ultima?.has('tipo')).toBe(false)
      expect(ultima?.has('arquivados')).toBe(false)
    })
  })

  it('o título buscado não conta como filtro', async () => {
    const falsa = await abrirComFiltros()

    await fireEvent.changeText(screen.getByLabelText('Buscar por título'), 'Estatuto')
    await waitFor(() => expect(listas(falsa).at(-1)?.parametros.get('titulo')).toBe('Estatuto'))

    expect(screen.getByRole('button', { name: 'Filtros' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Limpar filtros' })).toBeEnabled()
  })

  it('cada troca de filtro recomeça a lista, sem o cursor da anterior', async () => {
    const falsa = await abrirComFiltros()

    await fireEvent.press(screen.getByTestId('documentos-filtro-tipo-DOCUMENTO'))

    await waitFor(() => expect(listas(falsa).at(-1)?.parametros.get('tipo')).toBe('DOCUMENTO'))
    expect(listas(falsa).at(-1)?.parametros.has('antes')).toBe(false)
  })
})
