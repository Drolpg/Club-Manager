import type { ReactNode } from 'react'
import type { NomeDaExplicacao } from '../explicacoes'
import { ComInformacao } from './Informacao'

interface CartaoProps {
  titulo?: string
  explicacao?: NomeDaExplicacao
  subtitulo?: string
  acoes?: ReactNode
  className?: string
  'aria-label'?: string
  tag?: 'section' | 'div' | 'article'
  children: ReactNode
}

export function Cartao({
  titulo,
  explicacao,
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
            {titulo && (
              <ComInformacao sobre={explicacao}>
                <h2 className="ds-cartao-titulo">{titulo}</h2>
              </ComInformacao>
            )}
            {subtitulo && <p className="ds-cartao-subtitulo">{subtitulo}</p>}
          </div>
          {acoes && <div className="ds-cartao-acoes">{acoes}</div>}
        </header>
      )}
      <div className="ds-cartao-corpo">{children}</div>
    </Tag>
  )
}
