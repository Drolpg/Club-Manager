import type { ReactNode } from 'react'
import type { NomeDaExplicacao } from '../explicacoes'
import { ComInformacao } from './Informacao'

export type DestaqueMetrica = 'padrao' | 'ok' | 'aviso' | 'erro' | 'marca'

interface CartaoMetricaProps {
  rotulo: string
  explicacao?: NomeDaExplicacao
  valor: string | number
  detalhe?: string
  destaque?: DestaqueMetrica
  className?: string
  children?: ReactNode
}

export function CartaoMetrica({
  rotulo,
  explicacao,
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
      <ComInformacao sobre={explicacao}>
        <span className="ds-metrica-rotulo">{rotulo}</span>
      </ComInformacao>
      <strong className="ds-metrica-valor">{valor}</strong>
      {detalhe && <span className="ds-metrica-detalhe">{detalhe}</span>}
      {children}
    </div>
  )
}
