import { screen, waitFor, within } from '@testing-library/react'
import { expect } from 'vitest'

/** Confirma a ação sensível no diálogo aberto e espera ele fechar. `botao` é o nome da ação. */
export async function confirmarNoDialogo(user: { click: (alvo: Element) => Promise<void> }, botao: string) {
  const dialogo = within(await screen.findByRole('dialog'))
  await user.click(dialogo.getByRole('button', { name: botao }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
}
