import { useId } from 'react'
import { FalhaComNovaTentativa, Selecao } from '../componentes'
import type { MotivosDoTipo } from '../useFinanceiro'

export function AreaDeTexto({
  rotulo,
  valor,
  aoMudar,
  erros,
  linhas = 3,
}: {
  rotulo: string
  valor: string
  aoMudar: (valor: string) => void
  erros?: string[]
  linhas?: number
}) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <textarea
        id={id}
        rows={linhas}
        maxLength={1000}
        value={valor}
        onChange={(evento) => aoMudar(evento.target.value)}
        aria-invalid={!!erros?.length}
      />
      {erros?.map((erro) => (
        <p key={erro} className="erro-de-campo">
          {erro}
        </p>
      ))}
    </div>
  )
}

export function SeletorDeMotivo({
  motivos,
  valor,
  aoMudar,
  erros,
}: {
  motivos: MotivosDoTipo
  valor: string
  aoMudar: (valor: string) => void
  erros?: string[]
}) {
  return (
    <>
      <Selecao rotulo="Motivo" value={valor} aoMudar={aoMudar}>
        <option value="">Escolha um motivo</option>
        {motivos.itens.map((m) => (
          <option key={m.id} value={m.id}>
            {m.texto}
          </option>
        ))}
      </Selecao>
      {motivos.falhou && (
        <FalhaComNovaTentativa aoTentar={motivos.tentarDeNovo}>
          Não foi possível carregar os motivos.
        </FalhaComNovaTentativa>
      )}
      {erros?.map((erro) => (
        <p key={erro} className="erro-de-campo">
          {erro}
        </p>
      ))}
    </>
  )
}
