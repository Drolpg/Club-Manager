export type TomDaMedida = 'padrao' | 'ok' | 'aviso' | 'erro'

/** Um rótulo pequeno sobre um valor, sem moldura própria: fica dentro de um cartão ou do destaque. */
export function Medida({
  rotulo,
  valor,
  tom = 'padrao',
  grande = false,
}: {
  rotulo: string
  valor: string
  tom?: TomDaMedida
  grande?: boolean
}) {
  return (
    <div className={`ds-medida ds-medida--${tom}${grande ? ' ds-medida--grande' : ''}`}>
      <small>{rotulo}</small>
      <strong>{valor}</strong>
    </div>
  )
}
