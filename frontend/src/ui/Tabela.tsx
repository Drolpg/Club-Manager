import type { ReactNode } from 'react'

export function Tabela({ className, children }: { className?: string; children: ReactNode }) {
  const classe = className ? `ds-tabela-envoltoria ${className}` : 'ds-tabela-envoltoria'
  return <div className={classe}>{children}</div>
}
