import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { Botao, Campo, Secao, SeletorDeOpcao, Texto } from './index'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(limparArmazenamento)

type No = { props: { style?: unknown }; parent: No | null }

// O primeiro ancestral (ou o próprio nó) que desenha um contorno arredondado.
function caixaDe(no: No) {
  let atual: No | null = no
  while (atual) {
    const estilo = StyleSheet.flatten(atual.props.style as never) as Record<string, number> | undefined
    if (estilo?.borderRadius !== undefined) return estilo
    atual = atual.parent
  }
  throw new Error('sem caixa arredondada')
}

describe('formas dos componentes', () => {
  it('controles têm raio 14 e o cartão tem raio 22 com 16 de respiro', async () => {
    const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
    await render(
      <Provedores>
        <Botao rotulo="Entrar" aoTocar={() => undefined} testID="botao" />
        <Campo rotulo="Senha" valor="" aoMudar={() => undefined} testID="campo" />
        <SeletorDeOpcao rotulo="Categoria" opcoes={[]} valor="" aoEscolher={() => undefined} />
        <Secao titulo="Resumo">
          <Texto>conteúdo</Texto>
        </Secao>
      </Provedores>,
    )

    const botao = caixaDe((await screen.findByTestId('botao')) as unknown as No)
    const campo = caixaDe(screen.getByTestId('campo') as unknown as No)
    const seletor = caixaDe(screen.getByRole('button', { name: /^Categoria/ }) as unknown as No)
    const cartao = caixaDe(screen.getByText('conteúdo') as unknown as No)

    expect([botao.borderRadius, campo.borderRadius, seletor.borderRadius]).toEqual([14, 14, 14])
    expect(cartao).toMatchObject({ borderRadius: 22, padding: 16 })
  })
})
