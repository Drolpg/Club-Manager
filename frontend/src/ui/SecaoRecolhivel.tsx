import type { ReactNode } from 'react'
import { IconeSetaBaixo } from './Icones'

export function SecaoRecolhivel({
  titulo,
  aberta = false,
  className,
  children,
}: {
  titulo: string
  aberta?: boolean
  className?: string
  children: ReactNode
}) {
  const classe = className ? `ds-recolhivel ${className}` : 'ds-recolhivel'
  return (
    <details className={classe} open={aberta || undefined}>
      <summary>
        <span>{titulo}</span>
        <IconeSetaBaixo />
      </summary>
      <div className="ds-recolhivel-corpo">{children}</div>
    </details>
  )
}
