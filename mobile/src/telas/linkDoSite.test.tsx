// O link de convite, de verificação ou de redefinição tocado fora do app (App Links). Segue o mesmo fluxo do
// link colado, com o token só em memória, e não age sobre a conta de quem já entrou (RNF-17).
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'

import { descartarLinkRecebido, linkRecebido } from '@/acesso/linkRecebido'
import { redirectSystemPath } from '@/app/+native-intent'
import { apiFalsa, json, semConteudo, sessaoAtual } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { definirLinks, ouvirLinks, receberLink, ultimoLink } from '@/test/linksFalsos'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const SITE = 'http://localhost:8000'
const AVISO = 'Este link é para usar fora da sua conta. Saia do app para continuar.'
const CONSULTAR = 'POST /api/v1/acesso/app/convites/consultar/'

beforeAll(ouvirLinks)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  descartarLinkRecebido()
  definirLinks({ daIntencao: null, ultimo: null })
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrir(inicial = '/') {
  const falsa = apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 0, mais_recente_id: null }),
    [CONSULTAR]: semConteudo,
    'POST /api/v1/acesso/app/verificacoes/': semConteudo,
  })
  jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => falsa.fetch(entrada as Request))
  await renderRouter('./src/app', { initialUrl: inicial })
  return falsa
}

/** O app aberto pelo link, como o roteador faz: passa pelo gancho e usa o que ele devolve. */
async function abrirPeloLink(link: string) {
  definirLinks({ daIntencao: link, ultimo: link })
  const inicial = redirectSystemPath({ path: link, initial: true })
  expect(inicial).toBe('/')
  return abrir(inicial)
}

const consultas = (falsa: ReturnType<typeof apiFalsa>) =>
  falsa.pedidos.filter((pedido) => pedido.rota === CONSULTAR).map((pedido) => JSON.stringify(pedido.corpo))

const naEntrada = () => screen.findByLabelText('Nome de usuário ou e-mail')

describe('fora da sessão', () => {
  it.each([
    ['convite', 'Cadastro', '/cadastro'],
    ['verificar', 'Verificação', '/verificacao'],
    ['redefinir-senha', 'Nova senha', '/nova-senha'],
  ])('o link de /%s/ que abre o app leva à tela dele, sem o token na rota', async (nome, titulo, caminho) => {
    await abrirPeloLink(`${SITE}/${nome}/tok-1`)

    expect(await screen.findByRole('header', { name: titulo })).toBeOnTheScreen()
    expect(screen).toHavePathname(caminho)
    expect(linkRecebido()).toBeNull()
    expect(ultimoLink()).toBeNull()
  })

  it('com o app aberto na entrada, abre o convite, e "Voltar" leva à entrada', async () => {
    const falsa = await abrir()
    await naEntrada()
    await act(async () => receberLink(`${SITE}/convite/tok-1`))

    expect(await screen.findByLabelText('Nome de usuário')).toBeOnTheScreen()
    expect(consultas(falsa)).toEqual([expect.stringContaining('tok-1')])
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await naEntrada()).toBeOnTheScreen()
  })

  it('o segundo link toma o lugar do primeiro', async () => {
    const falsa = await abrir()
    await naEntrada()
    await act(async () => receberLink(`${SITE}/convite/tok-1`))
    await screen.findByLabelText('Nome de usuário')
    await act(async () => receberLink(`${SITE}/convite/tok-2`))

    await waitFor(() => expect(consultas(falsa)).toHaveLength(2))
    expect(consultas(falsa)[1]).toContain('tok-2')
    expect(screen).toHavePathname('/cadastro')
  })

  it.each([['http://outro.org/convite/tok-1'], [`${SITE}/confirmar-email/tok-1`]])(
    '%s não abre tela nenhuma',
    async (link) => {
      const falsa = await abrir()
      await naEntrada()
      const antes = falsa.pedidos.length
      await act(async () => receberLink(link))
      expect(screen).toHavePathname('/entrar')
      expect(falsa.pedidos).toHaveLength(antes)
    },
  )
})

describe('com outra pessoa na sessão', () => {
  beforeEach(() => {
    guardado.set('cm.token', 'cma_guardado')
  })

  async function conferirAviso(falsa: ReturnType<typeof apiFalsa>) {
    expect(await screen.findByText(AVISO)).toBeOnTheScreen()
    expect(linkRecebido()).toBeNull()
    expect(consultas(falsa)).toEqual([])
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByText(AVISO)).toBeNull()
    expect(guardado.get('cm.token')).toBe('cma_guardado')
    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
  }

  it('o link recebido só mostra o aviso, e o token some', async () => {
    const falsa = await abrir()
    await screen.findByText(/^Olá/)
    await act(async () => receberLink(`${SITE}/convite/tok-1`))
    await conferirAviso(falsa)
  })

  it('o link que abre o app espera a sessão e mostra o aviso', async () => {
    await conferirAviso(await abrirPeloLink(`${SITE}/convite/tok-1`))
  })
})
