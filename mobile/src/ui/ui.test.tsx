import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { Botao, Campo, Escudo, Tela, Texto } from './index'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(limparArmazenamento)

function estilo(elemento: { props: { style?: unknown } }) {
  return StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
}

async function mostrar(conteudo: React.ReactElement) {
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await render(<Provedores>{conteudo}</Provedores>)
}

describe('componentes do app', () => {
  it('o botão principal usa a cor da marca, tem alvo de 44 e rótulo', async () => {
    const aoTocar = jest.fn()
    await mostrar(<Botao rotulo="Entrar" aoTocar={aoTocar} testID="botao-teste" />)
    const botao = await screen.findByTestId('botao-teste')
    await waitFor(() => expect(estilo(botao).backgroundColor).toBe('#0A7D32'))
    expect(estilo(botao).minHeight).toBeGreaterThanOrEqual(44)
    expect(estilo(botao).minWidth).toBeGreaterThanOrEqual(44)
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeOnTheScreen()
    await fireEvent.press(botao)
    expect(aoTocar).toHaveBeenCalled()
  })

  it('o botão desabilitado não responde ao toque', async () => {
    const aoTocar = jest.fn()
    await mostrar(<Botao rotulo="Entrar" aoTocar={aoTocar} desabilitado testID="botao-teste" />)
    await fireEvent.press(await screen.findByTestId('botao-teste'))
    expect(aoTocar).not.toHaveBeenCalled()
  })

  it('o campo de senha tem rótulo, mostra os erros e alterna mostrar/ocultar com alvo de 44', async () => {
    const aoMudar = jest.fn()
    const erros = ['Muito curta.']
    await mostrar(<Campo rotulo="Senha" valor="" aoMudar={aoMudar} segredo erros={erros} />)
    const campo = await screen.findByLabelText('Senha')
    expect(campo.props.secureTextEntry).toBe(true)
    expect(screen.getByText('Muito curta.')).toBeOnTheScreen()
    const alternar = screen.getByRole('button', { name: 'Mostrar senha' })
    expect(estilo(alternar).minHeight).toBeGreaterThanOrEqual(44)
    expect(estilo(alternar).minWidth).toBeGreaterThanOrEqual(44)
    await fireEvent.press(alternar)
    expect(screen.getByLabelText('Senha').props.secureTextEntry).toBe(false)
    expect(screen.getByRole('button', { name: 'Ocultar senha' })).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'abc')
    expect(aoMudar).toHaveBeenCalledWith('abc')
  })

  it('o texto usa a cor e a fonte do tema e acompanha o tamanho de fonte do sistema', async () => {
    await mostrar(<Texto variante="titulo">Olá</Texto>)
    const texto = await screen.findByText('Olá')
    await waitFor(() => expect(estilo(texto).color).toBe('#052E16'))
    expect(estilo(texto).fontFamily).toBe('PlusJakartaSans_700Bold')
    expect(texto.props.allowFontScaling).not.toBe(false)
  })

  it('a tela usa o fundo do tema', async () => {
    await mostrar(
      <Tela testID="tela-teste">
        <Texto>conteúdo</Texto>
      </Tela>,
    )
    const tela = await screen.findByTestId('tela-teste')
    await waitFor(() => expect(estilo(tela).backgroundColor).toBe('#F0FDF4'))
  })

  it('o escudo mostra a imagem da API com rótulo, ou o escudo padrão', async () => {
    await mostrar(<Escudo tamanho={64} />)
    const escudo = await screen.findByLabelText('Escudo do clube')
    await waitFor(() =>
      expect(escudo.props.source).toEqual({
        uri: 'http://localhost:8080/api/v1/marca/ativos/0190a0b0-0000-7000-8000-0000000000e5/',
      }),
    )
  })
})
