import type { CSSProperties, ReactNode } from 'react'

/**
 * O bloco escuro com a luz do clube e o número principal da tela. O valor encolhe com a largura do bloco e
 * com o seu tamanho em letras, para nunca quebrar nem ser cortado.
 */
export function Destaque({
  rotulo,
  valor,
  tom = 'padrao',
  children,
}: {
  rotulo: string
  valor: string
  tom?: 'padrao' | 'erro'
  children?: ReactNode
}) {
  return (
    <div className="ds-destaque">
      <small>{rotulo}</small>
      <strong
        className={`ds-destaque-valor ds-destaque-valor--${tom}`}
        style={{ '--letras': valor.length } as CSSProperties}
      >
        {valor}
      </strong>
      {children}
    </div>
  )
}
