import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '../App'

/** Abre o site inteiro no caminho dado. */
export function abrir(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}
