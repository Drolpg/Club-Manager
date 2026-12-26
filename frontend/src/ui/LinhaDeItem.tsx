import type { ReactNode } from 'react'
import { Icone, type NomeDeIcone } from './Icone'

/** Uma linha de lista: ícone no círculo, título com detalhe embaixo, valor e ação no fim. */
export function LinhaDeItem({
  icone,
  titulo,
  detalhe,
  valor,
  acao,
  tom = 'padrao',
  tag = 'li',
  'aria-label': ariaLabel,
}: {
  icone: NomeDeIcone
  titulo: ReactNode
  detalhe?: ReactNode
  valor?: ReactNode
  acao?: ReactNode
  tom?: 'padrao' | 'erro'
  tag?: 'li' | 'section' | 'div'
  'aria-label'?: string
}) {
  const Tag = tag
  return (
    <Tag className={`ds-linha ds-linha--${tom}`} aria-label={ariaLabel}>
      <span className="ds-linha-icone">
        <Icone nome={icone} />
      </span>
      <div className="ds-linha-meio">
        {titulo}
        {detalhe && <div className="ds-linha-detalhe">{detalhe}</div>}
      </div>
      {(valor !== undefined || acao) && (
        <div className="ds-linha-fim">
          {valor !== undefined && <strong className="ds-linha-valor">{valor}</strong>}
          {acao}
        </div>
      )}
    </Tag>
  )
}
