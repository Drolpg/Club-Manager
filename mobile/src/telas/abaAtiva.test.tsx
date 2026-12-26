import Ionicons from '@expo/vector-icons/Ionicons'
import { fireEvent, screen } from '@testing-library/react-native'

import { apiFalsa, sessaoAtual, USUARIO_A } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

beforeEach(limparArmazenamento)

type Nome = keyof typeof Ionicons.glyphMap

// O ícone desenha um caractere da fonte: é ele que diz qual desenho está na tela.
function desenho(nome: Nome) {
  return String.fromCodePoint(Ionicons.glyphMap[nome] as number)
}

async function abrir() {
  guardado.set('cm.token', 'cma_guardado')
  await abrirApp(
    apiFalsa({
      'GET /api/v1/marca/': marcaDoClube(),
      'GET /api/v1/acesso/configuracao/': () => new Response('{"google_client_id":null}', { status: 200 }),
      'GET /api/v1/acesso/app/sessao/': sessaoAtual(USUARIO_A),
    }),
  )
  await screen.findByRole('tab', { name: 'Início' })
}

describe('aba ativa (RNF-21)', () => {
  it('é marcada por um traço, e não só pela cor, com o ícone de contorno', async () => {
    await abrir()

    expect(screen.getByTestId('aba-inicio-marca')).toBeOnTheScreen()
    expect(screen.queryByTestId('aba-mais-marca')).toBeNull()
    expect(screen.getByTestId('aba-inicio-icone')).toHaveTextContent(desenho('home-outline'))
    expect(screen.getByTestId('aba-financeiro-icone')).toHaveTextContent(desenho('wallet-outline'))
  })

  it('a marca acompanha a aba escolhida', async () => {
    await abrir()

    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))

    expect(await screen.findByTestId('aba-mais-marca')).toBeOnTheScreen()
    expect(screen.queryByTestId('aba-inicio-marca')).toBeNull()
    expect(screen.getByTestId('aba-inicio-icone')).toHaveTextContent(desenho('home-outline'))
  })
})
