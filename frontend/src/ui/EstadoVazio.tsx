import type { ReactNode } from 'react'

interface EstadoVazioProps {
  titulo?: string
  descricao?: string
  acao?: ReactNode
  className?: string
  children?: ReactNode
}

export function EstadoVazio({ titulo, descricao, acao, className, children }: EstadoVazioProps) {
  const classe = className ? `ds-estado-vazio ${className}` : 'ds-estado-vazio'
  return (
    <div className={classe}>
      {titulo && <strong className="ds-estado-vazio-titulo">{titulo}</strong>}
      {descricao && <p className="ds-estado-vazio-descricao">{descricao}</p>}
      {children}
      {acao && <div className="ds-estado-vazio-acao">{acao}</div>}
    </div>
  )
}
