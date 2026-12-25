import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { simularApi } from './test/api'
import { COMO_ADMIN } from './test/dados'
import { abrirComEndereco } from './test/navegar'

afterEach(() => vi.unstubAllGlobals())

describe('teclado na moldura', () => {
  it('o primeiro Tab oferece pular o menu, sem mudar o endereço', async () => {
    simularApi(COMO_ADMIN)
    const user = userEvent.setup()
    const endereco = abrirComEndereco('/perfil')
    await screen.findByRole('button', { name: 'Abrir menu' })
    await user.tab()
    const pular = screen.getByRole('link', { name: 'Pular para o conteúdo' })
    expect(pular).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(document.activeElement).toHaveAttribute('id', 'conteudo')
    expect(document.activeElement).toContainElement(screen.getByRole('heading', { level: 1 }))
    expect(endereco()).toBe('/perfil')
    expect(window.location.hash).toBe('')
  })

  it('ao abrir a gaveta, o foco entra nela, e o que está atrás não o recebe', async () => {
    simularApi(COMO_ADMIN)
    const user = userEvent.setup()
    abrirComEndereco('/perfil')
    const abrirMenu = await screen.findByRole('button', { name: 'Abrir menu' })
    await user.click(abrirMenu)
    const gaveta = document.getElementById('menu-lateral')!
    await waitFor(() => expect(gaveta).toContainElement(document.activeElement as HTMLElement))
    expect(document.querySelector('.conteudo-principal')).toHaveAttribute('inert')

    await user.keyboard('{Escape}')
    expect(document.querySelector('.conteudo-principal')).not.toHaveAttribute('inert')
    expect(abrirMenu).toHaveFocus()
  })

  it('com a gaveta aberta, "Pular para o conteúdo" também não recebe o foco', async () => {
    simularApi(COMO_ADMIN)
    const user = userEvent.setup()
    abrirComEndereco('/perfil')
    const pular = await screen.findByRole('link', { name: 'Pular para o conteúdo' })
    expect(pular).not.toHaveAttribute('inert')
    await user.click(screen.getByRole('button', { name: 'Abrir menu' }))
    expect(pular).toHaveAttribute('inert')

    await user.keyboard('{Escape}')
    expect(pular).not.toHaveAttribute('inert')
  })

  it('o menu rola até o item da tela aberta', async () => {
    simularApi(COMO_ADMIN)
    const rolar = vi.fn()
    Element.prototype.scrollIntoView = rolar
    try {
      abrirComEndereco('/perfil')
      const item = await screen.findByRole('link', { name: 'Meu perfil' })
      await waitFor(() => expect(rolar.mock.contexts).toContain(item))
      expect(rolar).toHaveBeenLastCalledWith({ block: 'nearest' })
    } finally {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    }
  })
})
