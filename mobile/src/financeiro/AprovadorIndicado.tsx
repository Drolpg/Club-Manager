import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { ItemDeEscolha, Texto } from '@/ui'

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
}: {
  elegiveis: Pessoa[]
  escolhido: string | null
  aoEscolher: (id: string) => void
  prefixo: string
}) {
  return (
    <View style={estilos.grupo} testID={`${prefixo}-aprovador`}>
      <Texto variante="forte">{TEXTOS.campoAprovadorIndicado}</Texto>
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
    </View>
  )
}

const estilos = StyleSheet.create({ grupo: { gap: 8 } })
