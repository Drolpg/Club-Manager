import type { ReactNode } from 'react'
import { Botao, EstadoVazio } from './ui'

/** A lista sem nada: com filtro, oferece limpar; sem filtro, diz o que fazer. */
export function ListaVazia({
  frase,
  filtros,
  aoLimpar,
  orientacao,
}: {
  frase?: ReactNode
  /** Os que estão valendo: qualquer um preenchido conta. */
  filtros: object
  aoLimpar: () => void
  orientacao: ReactNode
}) {
  const filtrada = Object.values(filtros).some(Boolean)

  function limpar() {
    // O botão some com a lista nova: o foco volta aos filtros, que ficam na tela.
    document.querySelector<HTMLElement>('.ds-filtros-resumo')?.focus()
    aoLimpar()
  }

  return (
    <EstadoVazio>
      {frase && <p>{frase}</p>}
      <p className="ajuda">{filtrada ? 'Limpe os filtros para ver a lista toda.' : orientacao}</p>
      {filtrada && (
        <Botao type="button" tamanho="pequeno" onClick={limpar}>
          Limpar filtros
        </Botao>
      )}
    </EstadoVazio>
  )
}
