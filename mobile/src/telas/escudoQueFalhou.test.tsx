// No primeiro uso, a rede pode responder a marca e falhar na imagem. O Android pede a imagem uma vez só e
// deixa o lugar vazio: o escudo do app aparece nele, e a do clube é tentada de novo.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Image } from 'react-native'

import { apiFalsa, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { MARCA_DO_CLUBE, marcaDoClube } from '@/test/marcaFalsa'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const URL_DO_ESCUDO = `http://localhost:8000${MARCA_DO_CLUBE.escudo_url}`
const FALHA = { nativeEvent: { error: 'falhou' } }

const escudo = () => screen.getByLabelText('Escudo do clube')
const daRede = () => escudo().props.source?.uri === URL_DO_ESCUDO

async function passar(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms)
  })
}

async function abrirNaEntrada() {
  await abrirApp(
    apiFalsa({
      'GET /api/v1/marca/': marcaDoClube(),
      'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    }),
  )
  await waitFor(() => expect(daRede()).toBe(true))
}

beforeEach(() => {
  limparArmazenamento()
})

afterEach(async () => {
  await act(async () => definirRede(true))
  jest.restoreAllMocks()
})

describe('escudo que não carregou na entrada (RF-162)', () => {
  it('mostra o escudo do app e volta ao do clube quando a nova tentativa consegue', async () => {
    const buscar = jest.spyOn(Image, 'prefetch').mockResolvedValue(true)
    await abrirNaEntrada()
    await fireEvent(escudo(), 'error', FALHA)

    expect(daRede()).toBe(false)
    expect(escudo().props.source).toBeTruthy()
    await passar(1000)
    expect(buscar).toHaveBeenCalledWith(URL_DO_ESCUDO)
    expect(daRede()).toBe(true)
  })

  it('para de tentar depois de algumas falhas, e recomeça quando a conexão volta', async () => {
    const buscar = jest.spyOn(Image, 'prefetch').mockRejectedValue(new Error('sem resposta'))
    await abrirNaEntrada()
    await fireEvent(escudo(), 'error', FALHA)

    await passar(10 * 60_000)
    expect(buscar).toHaveBeenCalledTimes(4)
    expect(daRede()).toBe(false)

    buscar.mockResolvedValue(true)
    await act(async () => definirRede(false))
    await passar(60_000)
    expect(buscar).toHaveBeenCalledTimes(4)
    await act(async () => definirRede(true))
    await passar(1000)
    expect(daRede()).toBe(true)
  })

  it('a imagem que chega, mas não abre, também esgota as tentativas', async () => {
    const buscar = jest.spyOn(Image, 'prefetch').mockResolvedValue(true)
    await abrirNaEntrada()
    for (let vez = 0; vez < 6; vez += 1) {
      if (daRede()) await fireEvent(escudo(), 'error', FALHA)
      await passar(60_000)
    }
    expect(buscar).toHaveBeenCalledTimes(4)
    expect(daRede()).toBe(false)
  })
})
