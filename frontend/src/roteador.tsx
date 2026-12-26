import type { ReactNode } from 'react'
import { createBrowserRouter } from 'react-router'
import App from './App.tsx'
import { ErroDoSite } from './ErroDoSite'
import { SaidaProtegida } from './saidaProtegida'

/** O site inteiro numa rota só: quem escolhe a tela é o `App`. Este roteador deixa segurar uma saída. */
export function criarRoteador(extra?: ReactNode) {
  return createBrowserRouter([
    {
      path: '*',
      errorElement: <ErroDoSite />,
      element: (
        <SaidaProtegida>
          <App />
          {extra}
        </SaidaProtegida>
      ),
    },
  ])
}
