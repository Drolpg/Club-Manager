// No Android, o papel de alerta só entra na descrição; quem faz o leitor de tela falar quando o texto aparece
// é a região viva (RNF-21).
import { render, screen } from '@testing-library/react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { criarProvedores } from '@/test/provedores'

import { Texto } from './index'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(limparArmazenamento)

async function mostrar(conteudo: React.ReactElement) {
  const { Provedores } = criarProvedores(apiFalsa())
  await render(<Provedores>{conteudo}</Provedores>)
}

it('o texto de erro é um alerta numa região viva', async () => {
  await mostrar(<Texto variante="erro">Valor inválido.</Texto>)

  expect((await screen.findByText('Valor inválido.')).props).toMatchObject({
    accessibilityRole: 'alert',
    accessibilityLiveRegion: 'polite',
  })
})

it('quem usa o texto pode pedir um anúncio mais urgente', async () => {
  await mostrar(
    <Texto variante="erro" accessibilityLiveRegion="assertive">
      O pedido mudou.
    </Texto>,
  )

  expect((await screen.findByText('O pedido mudou.')).props.accessibilityLiveRegion).toBe('assertive')
})

it('os outros textos não são anunciados sozinhos', async () => {
  await mostrar(<Texto>Mensalidade</Texto>)

  const { accessibilityRole, accessibilityLiveRegion } = (await screen.findByText('Mensalidade')).props
  expect([accessibilityRole, accessibilityLiveRegion]).toEqual([undefined, undefined])
})
