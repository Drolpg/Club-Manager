import type { ReactNode } from 'react'

export type TomDeSegmento = 'ok' | 'erro' | 'marca' | 'aviso'

export interface SegmentoProporcional {
  tom: TomDeSegmento
  percentual: number
}

export function BarraProporcional({
  rotulo,
  ariaLabel,
  segmentos,
}: {
  rotulo?: ReactNode
  ariaLabel: string
  segmentos: SegmentoProporcional[]
}) {
  return (
    <div className="barra-prop-bloco">
      {rotulo && (
        <div className="barra-prop-topo">
          <span>{rotulo}</span>
        </div>
      )}
      <div className="barra-prop-trilha" role="img" aria-label={ariaLabel}>
        {segmentos
          .filter((s) => s.percentual > 0)
          .map((s, indice) => (
            <div
              key={`${s.tom}-${indice}`}
              className={`barra-prop-seg barra-prop-seg--${s.tom}`}
              style={{ width: `${s.percentual}%` }}
            />
          ))}
      </div>
    </div>
  )
}
