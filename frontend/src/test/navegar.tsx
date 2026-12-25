import { render } from '@testing-library/react'
import { BrowserRouter, useLocation } from 'react-router'
import App from '../App'

/**
 * Abre o site como numa aba nova, com o histórico do navegador, e devolve como saber, a qualquer momento, em
 * que endereço ele está.
 */
export function abrirComEndereco(caminho: string) {
  const visto = { atual: caminho }
  function Endereco() {
    const { pathname, search } = useLocation()
    visto.atual = pathname + search
    return null
  }
  window.history.replaceState(null, '', caminho)
  render(
    <BrowserRouter>
      <App />
      <Endereco />
    </BrowserRouter>,
  )
  return () => visto.atual
}
