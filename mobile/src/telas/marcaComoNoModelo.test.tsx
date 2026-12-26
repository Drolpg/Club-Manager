import { fireEvent, screen, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { MARCA_DO_CLUBE } from '@/test/marcaFalsa'
import {
  abrirMarca,
  apiDaMarca,
  HISTORICO_DA_MARCA,
  MARCA,
  marcaVigente,
  registroDaMarca,
  urlDoAtivo,
} from '@/test/marcaGestaoFalsa'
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

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  mockEscala = 1
})

const TEMA: Record<string, string> = MARCA_DO_CLUBE.temas.claro
const AVISO = {
  tema: 'claro',
  papel: 'primaria',
  cor_original: '#FDE047',
  cor_ajustada: '#756720',
  contraste: 4.52,
}

type Elemento = { props: { style?: unknown } }
function estilo(elemento: Elemento) {
  const bruto = elemento.props.style
  const pronto = typeof bruto === 'function' ? bruto({ pressed: false }) : bruto
  return StyleSheet.flatten(pronto as never) as Record<string, unknown>
}

async function abrir(extras: Parameters<typeof apiDaMarca>[0] = {}) {
  const vigente = marcaVigente({ escudo_url: urlDoAtivo(1), avisos_contraste: [AVISO] })
  await abrirMarca(apiDaMarca(extras, vigente))
  await screen.findByDisplayValue('#0A7D32')
}

describe('a tela Marca nas peças das outras telas (RF-169, RNF-21)', () => {
  it.each([1, 2])('tem as medidas, os cartões e o botão de cada ação, na letra a %s', async (escala) => {
    mockEscala = escala
    await abrir()
    const rolagem = screen.getByTestId('marca-conteudo')
    expect(estilo({ props: { style: rolagem.props.contentContainerStyle } })).toMatchObject({
      paddingHorizontal: 16,
      gap: 14,
    })

    // O aviso é um cartão com a borda de aviso, e continua anunciado.
    const avisos = screen.getByTestId('marca-avisos')
    expect(estilo(avisos)).toMatchObject({ borderRadius: 22, borderColor: TEMA['--aviso'] })
    expect(avisos.parent!.props.accessibilityRole).toBe('alert')
    expect(within(avisos).getByText(/^Tema claro \(primaria\)/)).toBeOnTheScreen()

    // Um slot se separa do outro pela divisória do cartão, e os botões descem inteiros com a letra grande.
    const slot = screen.getByTestId('slot-escudo')
    expect(estilo(slot).borderColor).toBe(TEMA['--cartao-borda'])
    const enviar = within(slot).getByRole('button', { name: 'Enviar Escudo' })
    expect(estilo(enviar.parent!.parent!)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' })

    // O que apaga ou desfaz leva o contorno de perigo; a amostra, o raio dos campos.
    for (const nome of ['Remover Escudo', 'Restaurar padrão']) {
      expect(estilo(screen.getByRole('button', { name: nome }))).toMatchObject({
        borderWidth: 1,
        borderColor: TEMA['--erro'],
      })
    }
    const amostra = screen.getByTestId('amostra-cor_primaria', { includeHiddenElements: true })
    expect(estilo(amostra).borderRadius).toBe(14)
  })

  it('o histórico separa os registros por uma divisória, menos antes do primeiro', async () => {
    await abrir({
      [HISTORICO_DA_MARCA]: () =>
        json(200, [
          registroDaMarca({ criado_em: '2026-03-05T17:07:00Z' }),
          registroDaMarca({ criado_em: '2026-03-04T17:07:00Z' }),
        ]),
    })
    await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }))
    const [primeiro, segundo] = await screen.findAllByTestId('registro-da-marca')
    expect(estilo(primeiro!).borderTopWidth).toBeUndefined()
    expect(estilo(segundo!)).toMatchObject({ borderTopWidth: 1, borderTopColor: TEMA['--cartao-borda'] })
  })

  it('sem a marca carregada, a falha é a das outras telas', async () => {
    await abrirMarca(apiDaMarca({ [MARCA]: erroDaApi(500, 'INTERNAL_ERROR') }))
    // A marca pública tenta de novo sozinha antes de dar o erro.
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' }, { timeout: 15_000 })
    expect(estilo(tentar.parent!)).toMatchObject({ borderRadius: 22, padding: 20 })
  }, 30_000)
})
