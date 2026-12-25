import { useId } from 'react'
import { FalhaComNovaTentativa, Selecao } from '../componentes'
import type { PessoaFinanceira } from '../api/financeiro'
import type { MotivosDoTipo, PessoasParaEscolher } from '../useFinanceiro'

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

const NENHUMA_PESSOA = 'Nenhuma pessoa disponível para escolher.'

/** Uma pessoa, pelo nome. É obrigatória: sem escolher, o formulário não é enviado. */
export function SeletorDePessoa({
  rotulo,
  pessoas,
  valor,
  aoMudar,
  erros,
}: {
  rotulo: string
  pessoas: PessoaFinanceira[] | null
  valor: string
  aoMudar: (id: string) => void
  erros?: string[]
}) {
  return (
    <>
      <Selecao rotulo={rotulo} value={valor} aoMudar={aoMudar} aria-invalid={!!erros?.length} required>
        <option value="">Escolha a pessoa</option>
        {pessoas?.map((pessoa) => (
          <option key={pessoa.id} value={pessoa.id}>
            {pessoa.nome}
          </option>
        ))}
      </Selecao>
      {pessoas?.length === 0 && <p className="ajuda">{NENHUMA_PESSOA}</p>}
      {erros?.map((erro) => (
        <p key={erro} className="erro-de-campo">
          {erro}
        </p>
      ))}
    </>
  )
}

/** Uma pessoa para filtrar uma lista: ao contrário de `SeletorDePessoa`, começa em todas. */
export function FiltroDePessoa({
  pessoas,
  valor,
  aoMudar,
}: {
  pessoas: PessoaFinanceira[] | null
  valor?: string
  aoMudar: (id: string | undefined) => void
}) {
  return (
    <Selecao rotulo="Filtrar por pessoa" value={valor ?? ''} aoMudar={(id) => aoMudar(id || undefined)}>
      <option value="">Todas</option>
      {pessoas?.map((pessoa) => (
        <option key={pessoa.id} value={pessoa.id}>
          {pessoa.nome}
        </option>
      ))}
    </Selecao>
  )
}

/** Várias pessoas, pelo nome. */
export function SeletorDePessoas({
  rotulo,
  pessoas,
  selecionadas,
  aoMudar,
  erros,
}: {
  rotulo: string
  pessoas: PessoaFinanceira[] | null
  selecionadas: string[]
  aoMudar: (ids: string[]) => void
  erros?: string[]
}) {
  function alternar(id: string, marcada: boolean) {
    aoMudar(marcada ? [...selecionadas, id] : selecionadas.filter((outro) => outro !== id))
  }

  return (
    <fieldset>
      <legend>{rotulo}</legend>
      <div className="grupo-opcoes">
        {pessoas?.map((pessoa) => (
          <label key={pessoa.id} className="opcao">
            <input
              type="checkbox"
              checked={selecionadas.includes(pessoa.id)}
              onChange={(evento) => alternar(pessoa.id, evento.target.checked)}
            />
            <span>{pessoa.nome}</span>
          </label>
        ))}
      </div>
      {pessoas?.length === 0 && <p className="ajuda">{NENHUMA_PESSOA}</p>}
      {!!pessoas?.length && selecionadas.length === 0 && (
        <p className="ajuda">Escolha ao menos uma pessoa.</p>
      )}
      {erros?.map((erro) => (
        <p key={erro} className="erro-de-campo">
          {erro}
        </p>
      ))}
    </fieldset>
  )
}

/** O aviso da lista de pessoas que não carregou, com a nova tentativa. */
export function FalhaDasPessoas({ pessoas }: { pessoas: PessoasParaEscolher }) {
  if (!pessoas.falhou) return null
  return (
    <FalhaComNovaTentativa aoTentar={pessoas.tentarDeNovo}>
      Não foi possível carregar as pessoas.
    </FalhaComNovaTentativa>
  )
}
