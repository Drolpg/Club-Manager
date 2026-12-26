import type { CSSProperties, ReactNode } from 'react'

export type TomDeSelo = 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca'

export function SeloDeSituacao({
  tom = 'neutro',
  className,
  style,
  children,
}: {
  tom?: TomDeSelo
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  const classes = ['ds-selo', `ds-selo--${tom}`]
  if (className) classes.push(className)
  return (
    <span className={classes.join(' ')} style={style}>
      {children}
    </span>
  )
}
