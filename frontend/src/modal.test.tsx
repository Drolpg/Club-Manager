import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { useConfirmacao } from './useConfirmacao'

// RNF-15: o diálogo recebe o foco, prende o Tab, fecha com Esc e devolve o foco ao botão que o abriu.

function Tela({ acao }: { acao: () => Promise<unknown> }) {
  const { pedirConfirmacao, dialogo } = useConfirmacao()
  return (
    <>
      <button
        type="button"
        onClick={() => pedirConfirmacao({ rotulo: 'Apagar', texto: 'Some da lista.', acao })}
      >
        Abrir
      </button>
      <button type="button">Atrás do diálogo</button>
      {dialogo}
    </>
  )
}

async function abrirDialogo(acao: () => Promise<unknown> = async () => undefined) {
  const user = userEvent.setup()
  render(<Tela acao={acao} />)
  await user.click(screen.getByRole('button', { name: 'Abrir' }))
  return { user, dialogo: screen.getByRole('dialog') }
}

const botao = (name: string) => screen.getByRole('button', { name })

describe('diálogo de confirmação', () => {
  it('recebe o foco e anuncia o título e o efeito', async () => {
    const { dialogo } = await abrirDialogo()

    expect(dialogo).toHaveFocus()
    expect(dialogo).toHaveAccessibleName('Apagar')
    expect(dialogo).toHaveAccessibleDescription(/Some da lista\./)
  })

  it('Esc cancela sem executar e devolve o foco', async () => {
    const acao = vi.fn(async () => undefined)
    const { user } = await abrirDialogo(acao)

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(acao).not.toHaveBeenCalled()
    expect(botao('Abrir')).toHaveFocus()
  })

  it('o Tab dá a volta dentro do diálogo, nos dois sentidos', async () => {
    const { user } = await abrirDialogo()

    await user.tab({ shift: true })
    expect(botao('Cancelar')).toHaveFocus()
    await user.tab()
    expect(botao('Fechar')).toHaveFocus()
    await user.tab()
    await user.tab()
    await user.tab()
    expect(botao('Fechar')).toHaveFocus()
  })

  it('durante o envio não fecha, e ao terminar devolve o foco', async () => {
    let terminar: (valor?: unknown) => void = () => undefined
    const { user } = await abrirDialogo(() => new Promise((resolver) => (terminar = resolver)))
    await user.click(botao('Apagar'))

    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(botao('Cancelar')).toBeDisabled()

    await act(async () => terminar())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(botao('Abrir')).toHaveFocus()
  })
})
