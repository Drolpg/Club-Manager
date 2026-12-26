import { useId, useState } from 'react'
import { MensagensDoCampo } from './componentes'
import { MESES, hoje } from './formatos'

// O primeiro ano que a API aceita, e quantos à frente cabem no fluxo de caixa, de até 60 meses.
const PRIMEIRO_ANO = 2000
const ANOS_A_FRENTE = 5

/** Do mais novo para o mais antigo. O escolhido aparece mesmo fora da faixa, para a pessoa ver e trocar. */
function anosAte(ultimo: number, escolhido: number): number[] {
  const anos = Array.from({ length: ultimo - PRIMEIRO_ANO + 1 }, (_, i) => ultimo - i)
  return anos.includes(escolhido) ? anos : [...anos, escolhido].sort((a, b) => b - a)
}

/**
 * Um mês, em "2026-11", por dois seletores: o campo de mês do navegador vira texto livre no Firefox e no
 * Safari de computador. O ano já vem no de hoje; sem mês escolhido, o valor é vazio.
 */
export function CampoDeMes({
  rotulo,
  valor,
  max,
  aviso,
  erros,
  aoMudar,
}: {
  rotulo: string
  valor: string
  /** O último mês que se pode escolher, em "2026-11". */
  max?: string
  aviso?: string
  erros?: string[]
  aoMudar: (valor: string) => void
}) {
  const id = useId()
  const [anoEscolhido, definirAnoEscolhido] = useState(() => hoje().slice(0, 4))
  const ano = valor.slice(0, 4) || anoEscolhido
  const mes = valor.slice(5)
  const ultimoAno = max ? Number(max.slice(0, 4)) : Number(hoje().slice(0, 4)) + ANOS_A_FRENTE
  const comProblema = !!aviso || !!erros?.length
  const ligacao = {
    'aria-invalid': comProblema,
    'aria-describedby': comProblema ? `${id}-erros` : undefined,
  }

  return (
    <div className="campo campo-de-mes">
      <label htmlFor={id}>{rotulo}</label>
      <div className="campo-de-mes-seletores">
        <select
          id={id}
          value={mes}
          onChange={(evento) => {
            // Guarda o ano à vista: sem mês, o valor fica vazio e não o traz mais.
            definirAnoEscolhido(ano)
            aoMudar(evento.target.value && `${ano}-${evento.target.value}`)
          }}
          {...ligacao}
        >
          <option value="">Escolha</option>
          {MESES.map((nome, indice) => {
            const numero = String(indice + 1).padStart(2, '0')
            return (
              <option key={numero} value={numero} disabled={!!max && `${ano}-${numero}` > max}>
                {nome}
              </option>
            )
          })}
        </select>
        <select
          aria-label={`${rotulo}: ano`}
          value={ano}
          onChange={(evento) => {
            definirAnoEscolhido(evento.target.value)
            if (mes) aoMudar(`${evento.target.value}-${mes}`)
          }}
          {...ligacao}
        >
          {anosAte(ultimoAno, Number(ano)).map((opcao) => (
            <option key={opcao} value={opcao}>
              {opcao}
            </option>
          ))}
        </select>
      </div>
      <MensagensDoCampo id={`${id}-erros`} aviso={aviso} erros={erros} />
    </div>
  )
}
