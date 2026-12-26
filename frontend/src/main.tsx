import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import './index.css'
import { naoReaproveitarPagina } from './paginaGuardada'
import { criarRoteador } from './roteador'

naoReaproveitarPagina()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={criarRoteador()} />
  </StrictMode>,
)
