import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CampoDeBusca } from './CampoDeBusca'

const aoBuscar = vi.fn()

function Tela({ minimo }: { minimo?: number }) {
  const [valor, definirValor] = useState('')
  return (
    <>
      <CampoDeBusca
        rotulo="Buscar"
        valor={valor}
        minimo={minimo}
        aoBuscar={(texto) => {
          aoBuscar(texto)
          definirValor(texto)
        }}
      />
      <button type="button" onClick={() => definirValor('')}>
        Limpar
      </button>
    </>
  )
}

const campo = () => screen.getByLabelText('Buscar')
const digitar = (value: string) => fireEvent.change(campo(), { target: { value } })
const passar = (ms: number) => act(() => vi.advanceTimersByTime(ms))

beforeEach(() => {
  vi.useFakeTimers()
  aoBuscar.mockClear()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('campo de busca', () => {
  it('consulta uma vez só, 400 ms depois da última tecla', () => {
    render(<Tela />)
    digitar('a')
    passar(399)
    digitar('ata ')
    passar(399)
    expect(aoBuscar).not.toHaveBeenCalled()
    passar(1)
    expect(aoBuscar.mock.calls).toEqual([['ata']])
    expect(campo()).toHaveValue('ata ')
  })

  it('Enter e sair do campo não esperam', () => {
    render(<Tela />)
    digitar('ata')
    // `false`: o Enter não chega ao formulário em volta.
    expect(fireEvent.keyDown(campo(), { key: 'Enter' })).toBe(false)
    expect(aoBuscar).toHaveBeenLastCalledWith('ata')
    digitar('')
    fireEvent.blur(campo())
    expect(aoBuscar).toHaveBeenLastCalledWith('')
    passar(1000)
    expect(aoBuscar).toHaveBeenCalledTimes(2)
  })

  it('com mínimo, o texto curto vale como busca vazia', () => {
    render(<Tela minimo={2} />)
    digitar('a')
    passar(400)
    expect(aoBuscar).not.toHaveBeenCalled()
    digitar('at')
    passar(400)
    digitar('a')
    passar(400)
    expect(aoBuscar.mock.calls).toEqual([['at'], ['']])
    expect(campo()).toHaveValue('a')
  })

  it('limpar por fora esvazia o campo', () => {
    render(<Tela />)
    digitar('ata')
    passar(400)
    digitar('ata de')
    expect(campo()).toHaveValue('ata de')
    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }))
    expect(campo()).toHaveValue('')
  })
})
