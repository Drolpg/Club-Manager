import { render } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import App from '../App'

/** Abre o site e devolve como saber, a qualquer momento, em que endereço ele está. */
export function abrirComEndereco(caminho: string) {
  const visto = { atual: caminho }
  function Endereco() {
    const { pathname, search } = useLocation()
    visto.atual = pathname + search
    return null
  }
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
      <Endereco />
    </MemoryRouter>,
  )
  return () => visto.atual
}
