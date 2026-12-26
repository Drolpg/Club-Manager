// O que o teclado ainda manda com o texto antigo, logo depois de "Limpar busca", não volta para o campo.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'

import { apiFalsa } from '@/test/apiFalsa'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { CampoDeBusca } from './index'

function Busca() {
  const [texto, definirTexto] = useState('diretor')
  return <CampoDeBusca rotulo="Buscar" valor={texto} aoMudar={definirTexto} testID="busca" />
}

async function abrir() {
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await render(
    <Provedores>
      <Busca />
    </Provedores>,
  )
}

const digitar = (texto: string) => fireEvent.changeText(screen.getByTestId('busca'), texto)
const valor = () => screen.getByTestId('busca').props.value

it('as letras que chegam emendadas ao texto apagado ficam sem ele', async () => {
  await abrir()
  await fireEvent.press(screen.getByRole('button', { name: 'Limpar busca' }))
  expect(valor()).toBe('')

  await digitar('diretora')
  expect(valor()).toBe('a')
  await digitar('diretorab')
  expect(valor()).toBe('ab')
  // O campo do aparelho já se acertou com o do app.
  await digitar('abc')
  expect(valor()).toBe('abc')
})

it('digitar de novo a mesma palavra, ou colar uma que começa igual, vale como está', async () => {
  await abrir()
  await fireEvent.press(screen.getByRole('button', { name: 'Limpar busca' }))
  await digitar('diretor da base')
  expect(valor()).toBe('diretor da base')

  await fireEvent.press(screen.getByRole('button', { name: 'Limpar busca' }))
  await digitar('d')
  await digitar('diretor da base')
  await digitar('diretor da base 2')
  expect(valor()).toBe('diretor da base 2')
})

it('sem apagar pelo botão, nada é tirado', async () => {
  await abrir()
  await digitar('diretora')
  expect(valor()).toBe('diretora')
})
