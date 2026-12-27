import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { apiFalsa, semConteudo, sessaoAtual } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { estiloDoClube, idDoEstilo } from '@/test/estilosFalsos'
import { marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '0.1.0' } } }))

beforeEach(() => {
  limparArmazenamento()
  guardado.set('cm.token', 'cma_guardado')
})

function apiDentro() {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube({ tema_padrao: 'claro' }),
    'GET /api/v1/acesso/configuracao/': () => new Response('{"google_client_id":null}', { status: 200 }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
  })
}

async function abrirMais(api = apiDentro()) {
  await abrirApp(api)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
  await screen.findByText('Conta')
  return api
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('aba Mais', () => {
  it('mostra a conta como a API devolve, os três temas com o padrão do clube e a versão', async () => {
    await abrirMais()
    expect(screen.getByText('Ana Diretora')).toBeOnTheScreen()
    expect(screen.getByText('ana')).toBeOnTheScreen()
    expect(screen.getByText('ana@example.org')).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Claro, padrão do clube' })).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Escuro' })).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Neutro' })).toBeOnTheScreen()
    expect(screen.getByText('Versão 0.1.0')).toBeOnTheScreen()
  })

  it('trocar o tema vale na hora e fica guardado, sem pedido à API', async () => {
    const api = await abrirMais()
    const antes = api.pedidos.length
    await fireEvent.press(screen.getByRole('radio', { name: 'Escuro' }))
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Escuro' })).toBeChecked())
    expect(guardado.get('cm.tema')).toBe('escuro')
    expect(api.pedidos).toHaveLength(antes)
  })

  it('sair pede confirmação; cancelar não sai', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    const api = await abrirMais()
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }))
    const [titulo, texto, botoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Sair do app?')
    expect(texto).toBe('Você vai precisar entrar de novo neste aparelho.')
    expect(botoes?.map((botao) => botao.text)).toEqual(['Cancelar', 'Sair'])
    botoes?.[0]?.onPress?.()
    expect(api.pedidos.some((pedido) => pedido.rota.startsWith('DELETE'))).toBe(false)
    expect(guardado.get('cm.token')).toBe('cma_guardado')
  })

  it('sair confirmado encerra a sessão na API, apaga o token e volta à entrada', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    const api = await abrirMais()
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }))
    await alerta.mock.calls[0]?.[2]?.[1]?.onPress?.()
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(guardado.has('cm.token')).toBe(false)
    expect(api.pedidos.some((pedido) => pedido.rota === 'DELETE /api/v1/acesso/app/sessao/')).toBe(true)
    expect(screen.queryByText('Sua sessão terminou. Entre de novo.')).toBeNull()
  })
})

describe('estilos do clube no seletor de tema', () => {
  const comEstilos = (...estilos: unknown[]) => {
    const api = apiDentro()
    api.rotas['GET /api/v1/marca/'] = marcaDoClube({ estilos })
    return api
  }
  const CENTENARIO = 'Centenário, Estilo do clube, fundo escuro'

  it('sem estilo ativo, o grupo não aparece', async () => {
    await abrirMais()
    expect(screen.queryByText('Estilos do clube')).toBeNull()
    expect(screen.getAllByRole('radio')).toHaveLength(3)
  })

  it('aparecem abaixo dos temas, com o fundo, e só um fica marcado', async () => {
    const api = comEstilos(
      estiloDoClube(1, { nome: 'Centenário' }),
      estiloDoClube(2, { nome: '<b>Verão</b>', base: 'claro' }),
    )
    await abrirMais(api)
    expect(await screen.findByRole('header', { name: 'Estilos do clube' })).toBeOnTheScreen()
    expect(screen.getAllByRole('radio').map((opcao) => opcao.props.accessibilityLabel)).toEqual([
      'Claro, padrão do clube',
      'Escuro',
      'Neutro',
      CENTENARIO,
      '<b>Verão</b>, Estilo do clube, fundo claro',
    ])
    expect(screen.getByText('<b>Verão</b>')).toBeOnTheScreen()
    const antes = api.pedidos.length

    await fireEvent.press(screen.getByRole('radio', { name: CENTENARIO }))

    await waitFor(() => expect(screen.getByRole('radio', { name: CENTENARIO })).toBeChecked())
    expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(1)
    expect(guardado.get('cm.tema')).toBe(`estilo:${idDoEstilo(1)}:escuro`)
    expect(api.pedidos).toHaveLength(antes)
  })

  it('a amostra da cor é só decoração, e uma cor estranha não é desenhada', async () => {
    await abrirMais(comEstilos(estiloDoClube(1), estiloDoClube(2, { cor: 'url(x)' })))
    await screen.findByRole('header', { name: 'Estilos do clube' })
    const daOpcao = (numero: number) => `mais-estilo-${idDoEstilo(numero)}-amostra`
    expect(screen.queryByTestId(daOpcao(1))).toBeNull()
    const amostra = screen.getByTestId(daOpcao(1), { includeHiddenElements: true })
    expect(amostra).toHaveStyle({ backgroundColor: '#6D28D9' })
    expect(screen.queryByTestId(daOpcao(2), { includeHiddenElements: true })).toBeNull()
  })
})
