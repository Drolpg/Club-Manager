import type { ReactNode } from 'react'

interface CartaoProps {
  titulo?: string
  subtitulo?: string
  acoes?: ReactNode
  className?: string
  'aria-label'?: string
  tag?: 'section' | 'div' | 'article'
  children: ReactNode
}

export function Cartao({
  titulo,
  subtitulo,
  acoes,
  className,
  'aria-label': ariaLabel,
  tag = 'section',
  children,
}: CartaoProps) {
  const Tag = tag
  const classe = className ? `ds-cartao ${className}` : 'ds-cartao'
  return (
    <Tag className={classe} aria-label={ariaLabel}>
      {(titulo || subtitulo || acoes) && (
        <header className="ds-cartao-cabecalho">
          <div className="ds-cartao-titulos">
            {titulo && <h2 className="ds-cartao-titulo">{titulo}</h2>}
            {subtitulo && <p className="ds-cartao-subtitulo">{subtitulo}</p>}
          </div>
          {acoes && <div className="ds-cartao-acoes">{acoes}</div>}
        </header>
      )}
      <div className="ds-cartao-corpo">{children}</div>
    </Tag>
  )
}
