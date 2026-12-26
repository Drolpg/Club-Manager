import { useId, useState } from 'react'
import { correspondeBusca } from '../busca'
import { Campo, FalhaComNovaTentativa, Selecao, SelecaoDeFiltro } from '../componentes'
import type { PessoaFinanceira } from '../api/financeiro'
import type { NomeDaExplicacao } from '../explicacoes'
import { ComInformacao } from '../ui'
import type { MotivosDoTipo, PessoasParaEscolher } from '../useFinanceiro'

export function AreaDeTexto({
  rotulo,
  explicacao,
  valor,
  aoMudar,
  erros,
  linhas = 3,
}: {
  rotulo: string
  explicacao?: NomeDaExplicacao
  valor: string
  aoMudar: (valor: string) => void
  erros?: string[]
  linhas?: number
}) {
  const id = useId()
  return (
    <div className="campo">
      <ComInformacao sobre={explicacao}>
        <label htmlFor={id}>{rotulo}</label>
      </ComInformacao>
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
    <SelecaoDeFiltro rotulo="Filtrar por pessoa" opcoes={pessoas} valor={valor} aoMudar={aoMudar} />
  )
}

/** Várias pessoas, pelo nome. A busca só esconde: quem já foi escolhido continua escolhido. */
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
  const [busca, definirBusca] = useState('')
  const achadas = pessoas?.filter((pessoa) => correspondeBusca(pessoa.nome, busca))

  function alternar(id: string, marcada: boolean) {
    aoMudar(marcada ? [...selecionadas, id] : selecionadas.filter((outro) => outro !== id))
  }

  return (
    <fieldset>
      <legend>{rotulo}</legend>
      {!!pessoas?.length && (
        <Campo
          rotulo="Buscar pessoa"
          type="search"
          value={busca}
          aoMudar={definirBusca}
          onKeyDown={(evento) => {
            // Enter aqui é buscar, e a busca já aconteceu: não envia o formulário em volta.
            if (evento.key === 'Enter') evento.preventDefault()
          }}
        />
      )}
      <div className="grupo-opcoes">
        {achadas?.map((pessoa) => (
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
      {!!pessoas?.length && achadas?.length === 0 && <p className="ajuda">Nenhuma pessoa com esse nome.</p>}
      {!!pessoas?.length && (
        <p className="ajuda" role="status">
          {selecionadas.length === 0
            ? 'Escolha ao menos uma pessoa.'
            : selecionadas.length === 1
              ? '1 pessoa escolhida.'
              : `${selecionadas.length} pessoas escolhidas.`}
        </p>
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
