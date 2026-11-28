import type { ReactNode } from 'react'

export type DestaqueMetrica = 'padrao' | 'ok' | 'aviso' | 'erro' | 'marca'

interface CartaoMetricaProps {
  rotulo: string
  valor: string | number
  detalhe?: string
  destaque?: DestaqueMetrica
  className?: string
  children?: ReactNode
}

export function CartaoMetrica({
  rotulo,
  valor,
  detalhe,
  destaque = 'padrao',
  className,
  children,
}: CartaoMetricaProps) {
  const classes = ['ds-metrica', `ds-metrica--${destaque}`]
  if (className) classes.push(className)
  return (
    <div className={classes.join(' ')}>
      <span className="ds-metrica-rotulo">{rotulo}</span>
      <strong className="ds-metrica-valor">{valor}</strong>
      {detalhe && <span className="ds-metrica-detalhe">{detalhe}</span>}
      {children}
    </div>
  )
}
