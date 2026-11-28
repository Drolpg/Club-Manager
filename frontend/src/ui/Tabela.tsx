import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react'

export function Tabela({ className, children }: { className?: string; children: ReactNode }) {
  const classe = className ? `ds-tabela-envoltoria ${className}` : 'ds-tabela-envoltoria'
  return <div className={classe}>{children}</div>
}

export function TabelaDados({
  'aria-label': ariaLabel,
  className,
  children,
}: {
  'aria-label'?: string
  className?: string
  children: ReactNode
}) {
  return (
    <table role="table" aria-label={ariaLabel} className={className}>
      {children}
    </table>
  )
}

export function CabecalhoDaTabela({ children }: { children: ReactNode }) {
  return <thead role="rowgroup">{children}</thead>
}

export function CorpoDaTabela({ children }: { children: ReactNode }) {
  return <tbody role="rowgroup">{children}</tbody>
}

export function LinhaDaTabela({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <tr role="row" className={className}>
      {children}
    </tr>
  )
}

export function ColunaDaTabela({
  children,
  className,
  ...resto
}: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th scope="col" role="columnheader" className={className} {...resto}>
      {children}
    </th>
  )
}

interface CelulaProps extends TdHTMLAttributes<HTMLTableCellElement> {
  rotulo: string
  principal?: boolean
}

export function CelulaDaTabela({ rotulo, principal = false, children, ...resto }: CelulaProps) {
  return (
    <td
      role="cell"
      data-label={rotulo}
      data-principal={principal ? 'true' : undefined}
      {...resto}
    >
      {children}
    </td>
  )
}
