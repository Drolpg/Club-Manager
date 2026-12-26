import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'

import { apiFalsa, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

const NAO_RECONHECIDO = 'Não reconhecemos este link. Cole o link inteiro do convite ou do e-mail.'
const ENDERECO_DA_API = 'http://localhost:8000/'

function rotas() {
  return {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
  }
}

beforeEach(limparArmazenamento)

afterEach(() => {
  jest.restoreAllMocks()
})

async function irParaAbrirLink() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
  expect(await screen.findByRole('header', { name: 'Abrir um link' })).toBeOnTheScreen()
}

async function colar(texto: string) {
  await fireEvent.changeText(screen.getByLabelText('Link'), texto)
  await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
}

function enderecosPedidos(api: ReturnType<typeof apiFalsa>): string[] {
  return api.fetch.mock.calls.map(([pedido]) => pedido.url)
}

describe('abrir um link', () => {
  it('a entrada leva a "Abrir um link", com a ajuda, o campo e os botões do catálogo', async () => {
    await abrirApp(apiFalsa(rotas()))
    await irParaAbrirLink()
    const ajuda = 'Recebeu um convite ou um e-mail do Club Manager? Copie o link e cole aqui.'
    expect(screen.getByText(ajuda)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen()
    expect(screen).toHavePathname('/abrir-link')
  })

  it.each([
    ['http://localhost:5173/convite/abc123', 'Cadastro', '/cadastro'],
    ['https://clube.exemplo.org/convite/abc123', 'Cadastro', '/cadastro'],
    ['http://localhost:5173/verificar/abc123', 'Verificação', '/verificacao'],
    ['https://outro.exemplo.net/verificar/abc123', 'Verificação', '/verificacao'],
    ['http://localhost:5173/redefinir-senha/abc123', 'Nova senha', '/nova-senha'],
    ['https://clube.exemplo.org/redefinir-senha/abc123', 'Nova senha', '/nova-senha'],
  ])('o link %s abre a tela certa e nenhum pedido vai a outro endereço', async (link, titulo, caminho) => {
    const api = apiFalsa(rotas())
    await abrirApp(api)
    await irParaAbrirLink()
    await colar(`Olá! Use este link: ${link}\nAté logo.`)
    expect(await screen.findByRole('header', { name: titulo })).toBeOnTheScreen()
    expect(screen).toHavePathname(caminho)
    expect(enderecosPedidos(api).every((url) => url.startsWith(ENDERECO_DA_API))).toBe(true)
    expect(enderecosPedidos(api).some((url) => url.includes('abc123'))).toBe(false)
  })

  it.each([
    [''],
    ['https://clube.exemplo.org/entrar'],
    ['abc123'],
    ['https://clube.exemplo.org/convite/'],
    ['https://clube.exemplo.org/convite/abc https://clube.exemplo.org/convite/xyz'],
  ])('o texto %j sem link reconhecido mostra o texto do catálogo, sem pedido', async (texto) => {
    const api = apiFalsa(rotas())
    await abrirApp(api)
    await irParaAbrirLink()
    const antes = api.pedidos.length
    await colar(texto)
    expect(await screen.findByText(NAO_RECONHECIDO)).toBeOnTheScreen()
    expect(screen).toHavePathname('/abrir-link')
    expect(api.pedidos.length).toBe(antes)
  })

  it('sem rede, colar e reconhecer o link funcionam', async () => {
    await abrirApp(apiFalsa(rotas()))
    await screen.findByRole('button', { name: 'Tenho um convite ou um link' })
    await act(async () => definirRede(false))
    await irParaAbrirLink()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled()
    await colar('https://clube.exemplo.org/convite/abc123')
    expect(await screen.findByRole('header', { name: 'Cadastro' })).toBeOnTheScreen()
  })

  it('o campo fica limpo depois de sair da tela', async () => {
    await abrirApp(apiFalsa(rotas()))
    await irParaAbrirLink()
    await colar('https://clube.exemplo.org/convite/abc123')
    await screen.findByRole('header', { name: 'Cadastro' })
    await act(async () => router.back())
    expect(await screen.findByRole('header', { name: 'Abrir um link' })).toBeOnTheScreen()
    expect(screen.getByLabelText('Link')).toHaveDisplayValue('')
  })

  it('voltar a "Abrir um link" descarta o link: o convite não abre mais sem colar de novo', async () => {
    await abrirApp(apiFalsa(rotas()))
    await irParaAbrirLink()
    await colar('https://clube.exemplo.org/convite/abc123')
    await screen.findByRole('header', { name: 'Cadastro' })
    await act(async () => router.back())
    await screen.findByRole('header', { name: 'Abrir um link' })
    await act(async () => router.push('/cadastro'))
    await waitFor(() => expect(screen).toHavePathname('/abrir-link'))
    expect(screen.queryByRole('header', { name: 'Cadastro' })).toBeNull()
  })

  it('"Voltar" leva à entrada', async () => {
    await abrirApp(apiFalsa(rotas()))
    await irParaAbrirLink()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(screen).toHavePathname('/entrar')
  })

  it('"Voltar" leva à entrada também quando a tela foi aberta sem passar por ela', async () => {
    const api = apiFalsa(rotas())
    jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => api.fetch(entrada as Request))
    await renderRouter('./src/app', { initialUrl: '/abrir-link' })
    await fireEvent.press(await screen.findByRole('button', { name: 'Voltar' }))
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(screen).toHavePathname('/entrar')
  })
})
