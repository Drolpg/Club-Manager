import { render } from '@testing-library/react'
import { useLocation } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach } from 'vitest'
import { criarRoteador } from '../roteador'

const abertos: ReturnType<typeof criarRoteador>[] = []

// Um roteador esquecido continuaria ouvindo o histórico no teste seguinte.
afterEach(() => abertos.splice(0).forEach((roteador) => roteador.dispose()))

/**
 * Abre o site como numa aba nova, com o roteador e o histórico de verdade, e devolve como saber, a qualquer
 * momento, em que endereço ele está.
 */
export function abrirComEndereco(caminho: string) {
  const visto = { atual: caminho }
  function Endereco() {
    const { pathname, search } = useLocation()
    visto.atual = pathname + search
    return null
  }
  window.history.replaceState(null, '', caminho)
  const roteador = criarRoteador(<Endereco />)
  abertos.push(roteador)
  render(<RouterProvider router={roteador} />)
  return () => visto.atual
}
