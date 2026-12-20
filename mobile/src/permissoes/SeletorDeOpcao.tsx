import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ItemDeEscolha, Texto } from '@/ui'
import { ALVO_MINIMO } from '@/ui/Botao'

interface Props {
  rotulo: string
  opcoes: { valor: string; nome: string }[]
  valor: string
  aoEscolher: (valor: string) => void
}

/** Escolha única recolhida: mostra o que está selecionado e só abre a lista quando tocada. */
export function SeletorDeOpcao({ rotulo, opcoes, valor, aoEscolher }: Props) {
  const { tema } = useMarca()
  const [aberto, definirAberto] = useState(false)
  const escolhida = opcoes.find((opcao) => opcao.valor === valor)?.nome ?? TEXTOS.permissoes.escolha

  return (
    <View style={estilos.seletor}>
      <Texto variante="forte">{rotulo}</Texto>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${rotulo}, ${escolhida}`}
        accessibilityState={{ expanded: aberto }}
        onPress={() => definirAberto(!aberto)}
        style={[estilos.botao, { borderColor: tema.bordaCampo }]}
      >
        <Texto>{escolhida}</Texto>
      </Pressable>
      {aberto &&
        opcoes.map((opcao) => (
          <ItemDeEscolha
            key={opcao.valor}
            rotulo={opcao.nome}
            escolhido={opcao.valor === valor}
            aoEscolher={() => {
              aoEscolher(opcao.valor)
              definirAberto(false)
            }}
          />
        ))}
    </View>
  )
}

const estilos = StyleSheet.create({
  seletor: { gap: 8 },
  botao: {
    minHeight: ALVO_MINIMO,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'center',
  },
})
