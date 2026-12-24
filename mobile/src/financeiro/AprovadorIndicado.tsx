import { TEXTOS } from '@/textos'
import { GrupoDoFormulario, ItemDeEscolha, Texto } from '@/ui'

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
  return (
    <GrupoDoFormulario
      titulo={TEXTOS.campoAprovadorIndicado}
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
