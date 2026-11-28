import type { ReactNode } from 'react'

export type TomDeSelo = 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca'

export function SeloDeSituacao({
  tom = 'neutro',
  className,
  children,
}: {
  tom?: TomDeSelo
  className?: string
  children: ReactNode
}) {
  const classes = ['ds-selo', `ds-selo--${tom}`]
  if (className) classes.push(className)
  return <span className={classes.join(' ')}>{children}</span>
}
