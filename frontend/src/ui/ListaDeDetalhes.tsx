import { Fragment, type ReactNode } from 'react'
import type { NomeDaExplicacao } from '../explicacoes'
import { Informacao } from './Informacao'

export interface ItemDeDetalhe {
  rotulo: string
  explicacao?: NomeDaExplicacao
  valor: ReactNode
  oculto?: boolean
}

export function ListaDeDetalhes({
  itens,
  className,
}: {
  itens: ItemDeDetalhe[]
  className?: string
}) {
  const visiveis = itens.filter((item) => !item.oculto)
  if (visiveis.length === 0) return null
  return (
    <dl className={className ? `ds-detalhes ${className}` : 'ds-detalhes'}>
      {visiveis.map((item) => (
        <Fragment key={item.rotulo}>
          <div className="ds-detalhe-item">
            <dt>
              {item.rotulo}
              {item.explicacao && <Informacao sobre={item.explicacao} />}
            </dt>
            <dd>{item.valor}</dd>
          </div>
        </Fragment>
      ))}
    </dl>
  )
}
