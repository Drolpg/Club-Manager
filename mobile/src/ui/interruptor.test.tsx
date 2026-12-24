import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { MARCA_NEUTRA } from '@/marca/marcaNeutra'
import { apiFalsa } from '@/test/apiFalsa'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { contraste, desenhoDaChave } from '@/test/contraste'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { Interruptor } from './index'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(limparArmazenamento)

const TEMAS = ['claro', 'escuro', 'neutro'] as const

async function mostrar(tema: (typeof TEMAS)[number], ligado: boolean, aoMudar = () => {}) {
  const marca = marcaDoClube({ temas: MARCA_NEUTRA.temas, tema_padrao: tema })
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marca }))
  await render(
    <Provedores>
      <Interruptor rotulo="Envolve custo" ligado={ligado} aoMudar={aoMudar} testID="chave" />
    </Provedores>,
  )
  return screen.findByRole('switch', { name: 'Envolve custo' })
}

describe('interruptor (RNF-21)', () => {
  it.each(TEMAS.flatMap((tema) => [[tema, false] as const, [tema, true] as const]))(
    'no tema %s, ligado %s, o trilho se distingue do cartão, e a bolinha, do trilho, com 3:1',
    async (tema, ligado) => {
      await mostrar(tema, ligado)
      const tokens = MARCA_NEUTRA.temas[tema]
      const esperado = tokens[ligado ? '--marca-primaria' : '--borda-campo']
      await waitFor(() => expect(desenhoDaChave('chave').trilho.backgroundColor).toBe(esperado))

      const { trilho, bolinha } = desenhoDaChave('chave')
      const [doTrilho, daBolinha] = [String(trilho.backgroundColor), String(bolinha.backgroundColor)]
      expect(contraste(doTrilho, tokens['--cartao-fundo']!)).toBeGreaterThanOrEqual(3)
      expect(contraste(daBolinha, doTrilho)).toBeGreaterThanOrEqual(3)
    },
  )

  it.each([false, true])('ligado %s, a bolinha é um círculo inteiro dentro do trilho', async (ligado) => {
    await mostrar('claro', ligado)
    const { trilho, bolinha } = desenhoDaChave('chave')
    const numero = (estilo: Record<string, unknown>, medida: string) => Number(estilo[medida])

    // O único vizinho dela é o trilho: a que sobra para fora some quando tem a cor do cartão.
    const folga = numero(trilho, 'padding')
    expect(folga).toBeGreaterThanOrEqual(2)
    expect(numero(bolinha, 'height') + 2 * folga).toBeLessThanOrEqual(numero(trilho, 'height'))
    expect(bolinha.width).toBe(bolinha.height)
    expect(bolinha.borderRadius).toBe(numero(bolinha, 'height') / 2)
    expect(trilho.alignItems).toBe(ligado ? 'flex-end' : 'flex-start')
  })

  it('o desenho do sistema fica transparente, e só ele recebe o toque e a leitura', async () => {
    const chave = await mostrar('escuro', false)

    expect(chave.props).toMatchObject({ trackTintColor: 'transparent', thumbTintColor: 'transparent' })
    const desenho = screen.getByTestId('chave-trilho', { includeHiddenElements: true })
    expect(desenho.props).toMatchObject({
      pointerEvents: 'none',
      importantForAccessibility: 'no-hide-descendants',
    })
  })

  it('diz o nome e o estado, tem alvo de 44 e avisa a mudança', async () => {
    const aoMudar = jest.fn()
    const chave = await mostrar('claro', true, aoMudar)

    expect(chave).toBeChecked()
    expect(StyleSheet.flatten(chave.props.style)).toMatchObject({ minWidth: 44, minHeight: 44 })
    await fireEvent(chave, 'valueChange', false)
    expect(aoMudar).toHaveBeenCalledWith(false)
  })
})
