import { act, fireEvent, screen } from '@testing-library/react-native'

import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { abrirCatalogo, apiDosCatalogos, TIPOS } from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import { TELAS } from '@/test/telasDosCatalogos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  definirRede(true)
})

describe('catálogos do clube sem conexão (RF-171)', () => {
  it.each(TELAS)('em "$nome", o carregado continua e a escrita fica bloqueada', async (tela) => {
    const api = apiDosCatalogos({ [tela.lista]: tela.itens })
    await abrirCatalogo(api, tela.rota, tela.titulo)
    await screen.findByText(tela.carregado)
    // Com o formulário de edição aberto, o "Salvar" também tem de ficar bloqueado.
    await fireEvent.press(screen.getAllByRole('button', { name: tela.editar })[0]!)
    if (tela.rota === '/motivos') {
      await fireEvent.press(screen.getByRole('button', { name: /^Tipo de decisão,/ }))
      await fireEvent.press(screen.getByRole('radio', { name: TIPOS[0]!.nome }))
    }
    const antes = api.pedidos.length

    await act(async () => definirRede(false))

    expect(screen.getAllByTestId('faixa-sem-conexao').length).toBeGreaterThan(0)
    expect(screen.getByText(tela.carregado)).toBeOnTheScreen()
    for (const nome of [...tela.escritas, tela.salvar]) {
      for (const botao of screen.getAllByRole('button', { name: nome })) {
        expect(botao).toBeDisabled()
        await fireEvent.press(botao)
      }
    }
    expect(api.pedidos).toHaveLength(antes)
  })
})
