import type { CSSProperties } from 'react'
import { porcentagem } from '../formatos'

/** O anel de duas partes: a primeira em ok, a outra em erro. `milesimos` chega pronto da API. */
export function Anel({
  milesimos,
  rotulo,
  ariaLabel,
}: {
  milesimos: number
  rotulo: string
  ariaLabel: string
}) {
  return (
    <div
      className="ds-anel"
      role="img"
      aria-label={ariaLabel}
      style={{ '--parte': milesimos / 10 } as CSSProperties}
    >
      <span>
        {porcentagem(milesimos)}
        <small>{rotulo}</small>
      </span>
    </div>
  )
}
