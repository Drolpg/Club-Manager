import { screen, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { apiFalsa, sessaoAtual, USUARIO_A } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { MARCA_DO_CLUBE, marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

beforeEach(limparArmazenamento)

function estilo(elemento: { props: { style?: unknown } }) {
  return StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
}

describe('cabeçalho do Início', () => {
  it('põe o escudo ao lado do nome do clube e da saudação, todos legíveis pelo leitor de tela', async () => {
    guardado.set('cm.token', 'cma_guardado')
    await abrirApp(
      apiFalsa({
        'GET /api/v1/marca/': marcaDoClube(),
        'GET /api/v1/acesso/configuracao/': () => new Response('{"google_client_id":null}', { status: 200 }),
        'GET /api/v1/acesso/app/sessao/': sessaoAtual(USUARIO_A),
      }),
    )

    const cabecalho = await screen.findByTestId('inicio-cabecalho')
    expect(estilo(cabecalho)).toMatchObject({ flexDirection: 'row', alignSelf: 'stretch' })

    const dentro = within(cabecalho)
    const escudo = dentro.getByLabelText('Escudo do clube')
    expect(estilo(escudo)).toMatchObject({ width: 48, height: 48 })
    // O nome chega da API depois do primeiro desenho do cabeçalho.
    expect(await dentro.findByText(MARCA_DO_CLUBE.nome_do_clube)).toBeOnTheScreen()
    expect(dentro.getByText('Olá, Ana Diretora.')).toBeOnTheScreen()
    // A coluna de texto pode encolher: com a fonte grande, o nome quebra em vez de sair da tela.
    expect(estilo(screen.getByTestId('inicio-cabecalho-textos')).flexShrink).toBe(1)
  })
})
