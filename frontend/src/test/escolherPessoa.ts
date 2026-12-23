import { within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/** Espera a lista chegar e escolhe a pessoa: na seleção `campo` ou, se for "caixa", marcando o nome dela. */
export async function escolherPessoa(formulario: HTMLElement, campo: string, nome: string) {
  const user = userEvent.setup()
  if (campo === 'caixa') {
    await user.click(await within(formulario).findByRole('checkbox', { name: nome }))
    return
  }
  const selecao = within(formulario).getByLabelText(campo)
  await within(selecao).findByRole('option', { name: nome })
  await user.selectOptions(selecao, nome)
}
