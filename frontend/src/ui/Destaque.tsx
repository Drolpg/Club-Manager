import type { CSSProperties, ReactNode } from 'react'
import type { NomeDaExplicacao } from '../explicacoes'
import { Informacao } from './Informacao'

/**
 * O bloco escuro com a luz do clube e o número principal da tela. O valor encolhe com a largura do bloco e
 * com o seu tamanho em letras, para nunca quebrar nem ser cortado. Os selos ficam na linha do rótulo.
 */
export function Destaque({
  rotulo,
  explicacao,
  valor,
  selos,
  tom = 'padrao',
  children,
}: {
  rotulo: string
  explicacao?: NomeDaExplicacao
  valor?: string
  selos?: ReactNode
  tom?: 'padrao' | 'erro'
  children?: ReactNode
}) {
  return (
    <div className="ds-destaque">
      <div className="ds-destaque-topo">
        <small>
          {rotulo}
          {explicacao && <Informacao sobre={explicacao} />}
        </small>
        {selos && (
          <>
            <span className="so-leitor">Situação:</span>
            {selos}
          </>
        )}
      </div>
      {valor !== undefined && (
        <strong
          className={`ds-destaque-valor ds-destaque-valor--${tom}`}
          style={{ '--letras': valor.length } as CSSProperties}
        >
          {valor}
        </strong>
      )}
      {children}
    </div>
  )
}
