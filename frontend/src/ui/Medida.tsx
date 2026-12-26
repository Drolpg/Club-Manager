import type { NomeDaExplicacao } from '../explicacoes'
import { Informacao } from './Informacao'

export type TomDaMedida = 'padrao' | 'ok' | 'aviso' | 'erro'

/** Um rótulo pequeno sobre um valor, sem moldura própria: fica dentro de um `dl`. */
export function Medida({
  rotulo,
  explicacao,
  valor,
  tom = 'padrao',
  grande = false,
}: {
  rotulo: string
  explicacao?: NomeDaExplicacao
  valor: string
  tom?: TomDaMedida
  grande?: boolean
}) {
  return (
    <div className={`ds-medida ds-medida--${tom}${grande ? ' ds-medida--grande' : ''}`}>
      <dt>
        {rotulo}
        {explicacao && <Informacao sobre={explicacao} />}
      </dt>
      <dd>{valor}</dd>
    </div>
  )
}
