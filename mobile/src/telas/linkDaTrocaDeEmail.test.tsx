import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { enderecoDaTrocaNoSite } from '@/acesso/link'
import { apiFalsa, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'

// RF-183: a confirmação do e-mail novo é do site. O link colado no app abre lá, sempre no endereço do build.

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'https://clube.exemplo.org/', desenvolvimento: false }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

const SITE = 'https://clube.exemplo.org'
const TOKEN = '0190a0b0:1vXyZ:assinatura'
const NO_SITE = `${SITE}/confirmar-email/${encodeURIComponent(TOKEN)}`

beforeEach(limparArmazenamento)

afterEach(() => {
  jest.restoreAllMocks()
})

describe('endereço da troca no site', () => {
  it.each([
    [`${SITE}/confirmar-email/${TOKEN}`],
    [NO_SITE],
    [`Abra: ${SITE}/confirmar-email/${TOKEN}.`],
    [`${SITE}/confirmar-email/${TOKEN} e ${SITE}/confirmar-email/${TOKEN}`],
    // O endereço colado nunca é aberto: só o token vale.
    [`https://falso.exemplo.net/confirmar-email/${TOKEN}`],
  ])('de %j sai o endereço do clube', (texto) => {
    expect(enderecoDaTrocaNoSite(texto, `${SITE}/`)).toBe(NO_SITE)
  })

  it.each([
    [''],
    [`${SITE}/confirmar-email/`],
    [`${SITE}/confirmar-email/%E0%A4%A`],
    [`${SITE}/convite/abc`],
    [`${SITE}/confirmar-email/abc e ${SITE}/confirmar-email/xyz`],
    [`${SITE}/confirmar-email/abc e ${SITE}/convite/abc`],
  ])('de %j não sai endereço nenhum', (texto) => {
    expect(enderecoDaTrocaNoSite(texto, SITE)).toBeNull()
  })

  it('sem o endereço do build, não há onde abrir', () => {
    expect(enderecoDaTrocaNoSite(NO_SITE, undefined)).toBeNull()
  })
})

describe('colar o link da troca em "Abrir um link"', () => {
  // O roteador copia o módulo na primeira vez que o usa: um `spyOn` por teste não chegaria à cópia.
  const abrir = jest.fn<Promise<true>, [string]>()
  beforeAll(() => {
    Object.assign(jest.requireMock('expo-linking'), { openURL: (url: string) => abrir(url) })
  })
  beforeEach(() => abrir.mockReset())

  async function colar(api: ReturnType<typeof apiFalsa>) {
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
    await fireEvent.changeText(
      await screen.findByLabelText('Link'),
      `https://falso.exemplo.net/confirmar-email/${TOKEN}`,
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
  }

  const api = () =>
    apiFalsa({
      'GET /api/v1/marca/': marcaDoClube(),
      'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    })

  it('abre o site do clube, limpa o campo e não manda o token à API', async () => {
    abrir.mockResolvedValue(true)
    const falsa = api()
    await colar(falsa)
    await waitFor(() => expect(abrir).toHaveBeenCalledTimes(1))
    expect(abrir).toHaveBeenCalledWith(NO_SITE)
    await waitFor(() => expect(screen.getByLabelText('Link')).toHaveDisplayValue(''))
    expect(screen).toHavePathname('/abrir-link')
    expect(screen.queryByTestId('abrir-link-erro')).toBeNull()
    expect(falsa.fetch.mock.calls.some(([pedido]) => pedido.url.includes('assinatura'))).toBe(false)
  })

  it('se o celular não abre o navegador, diz o que fazer', async () => {
    abrir.mockRejectedValue(new Error('sem navegador'))
    await colar(api())
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível abrir o navegador. Abra este link pelo e-mail ou em um computador.',
    )
    expect(screen.getByLabelText('Link')).toHaveDisplayValue(/confirmar-email/)
  })
})
