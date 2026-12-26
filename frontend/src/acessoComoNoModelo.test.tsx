import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import { SEM_GOOGLE, simularApi } from './test/api'

afterEach(() => vi.unstubAllGlobals())

function abrir(caminho: string) {
  simularApi({ ...SEM_GOOGLE, 'GET /acesso/sessao/': { usuario: null } })
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

it('Entrar mostra o clube com o escudo no quadro da noite, e o formulário embaixo', async () => {
  const { container } = abrir('/entrar')
  const titulo = await screen.findByRole('heading', { level: 1, name: 'Entrar' })
  const clube = screen.getByRole('region', { name: 'Club Manager' })
  expect(within(clube).getByText('Acesso restrito a diretores convidados')).toBeInTheDocument()
  expect(clube.querySelector('.ds-destaque')).not.toBeNull()
  expect(clube.compareDocumentPosition(titulo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(container.querySelector('.entrar-painel-marca')).toBeNull()
})

it('nas outras telas públicas, o voltar fica acima do título', async () => {
  abrir('/recuperar-senha')
  const titulo = await screen.findByRole('heading', { level: 1, name: 'Recuperar a senha' })
  const voltar = screen.getByRole('link', { name: 'Voltar' })
  expect(voltar).toHaveAttribute('href', '/entrar')
  expect(voltar.compareDocumentPosition(titulo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})
