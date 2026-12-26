import { TEXTOS } from '@/textos'
import { CampoDeEscolha, GrupoDoFormulario, ItemDeEscolha, MAXIMO_DE_OPCOES_ABERTAS, Texto } from '@/ui'

interface Pessoa {
  id: string
  nome: string
}

// Só aparece quando a API diz que a indicação é exigida, com a lista que ela entrega; quem decide se a
// indicação vale é a API (RF-035, RNF-16).
export function AprovadorIndicado({
  elegiveis,
  escolhido,
  aoEscolher,
  prefixo,
  emCartao,
}: {
  elegiveis: Pessoa[]
  escolhido: string | null
  aoEscolher: (id: string) => void
  prefixo: string
  emCartao?: boolean
}) {
  // Com muitas pessoas, um campo que abre a lista ao toque, com busca, no lugar da lista aberta.
  if (elegiveis.length > MAXIMO_DE_OPCOES_ABERTAS) {
    return (
      <CampoDeEscolha
        titulo={TEXTOS.campoAprovadorIndicado}
        informacao={TEXTOS.explicacoes.campos.aprovadorIndicado}
        opcoes={elegiveis}
        escolhido={escolhido}
        aoEscolher={aoEscolher}
        dica={TEXTOS.escolhaQuemDecide}
        prefixo={`${prefixo}-aprovador`}
        busca={{
          rotulo: TEXTOS.buscarPessoa,
          vazio: TEXTOS.nenhumaPessoaEncontrada,
          testID: `${prefixo}-aprovador-busca`,
        }}
        emCartao={emCartao}
      />
    )
  }
  return (
    <GrupoDoFormulario
      titulo={TEXTOS.campoAprovadorIndicado}
      informacao={TEXTOS.explicacoes.campos.aprovadorIndicado}
      emCartao={emCartao}
      testID={`${prefixo}-aprovador`}
    >
      {elegiveis.length === 0 ? (
        <Texto variante="suave">{TEXTOS.ninguemParaIndicar}</Texto>
      ) : (
        <>
          <Texto variante="suave">{TEXTOS.escolhaQuemDecide}</Texto>
          {elegiveis.map((pessoa) => (
            <ItemDeEscolha
              key={pessoa.id}
              rotulo={pessoa.nome}
              escolhido={escolhido === pessoa.id}
              aoEscolher={() => aoEscolher(pessoa.id)}
              testID={`${prefixo}-aprovador-${pessoa.id}`}
            />
          ))}
        </>
      )}
    </GrupoDoFormulario>
  )
}
