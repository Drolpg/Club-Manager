import Ionicons from '@expo/vector-icons/Ionicons'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { ALVO_MINIMO } from './Botao'
import type { Icone } from './LinhaDeItem'
import { Texto } from './Texto'

export interface Atalho {
  chave: string
  rotulo: string
  icone: Icone
  aoTocar: () => void
}

// Em 360 dp, "Documentos" não cabe em quatro colunas acima de 1,1; acima de 1,6, o nome vai ao lado (RNF-21).
const FONTE_MEDIA = 1.1
const FONTE_GRANDE = 1.6

// Recebe a lista já decidida por quem chama: aqui não há permissão nem ordem.
export function Atalhos({ itens }: { itens: readonly Atalho[] }) {
  const { tema } = useMarca()
  const { fontScale } = useWindowDimensions()
  if (itens.length === 0) return null
  const umaColuna = fontScale > FONTE_GRANDE
  const ladoALado = fontScale > FONTE_MEDIA ? estilos.duasColunas : estilos.emLinha
  const colunas = umaColuna ? estilos.umaColuna : ladoALado
  return (
    <View testID="atalhos" style={estilos.atalhos}>
      {itens.map((item) => (
        <Pressable
          // O React Native 0.88 não refaz a base da coluna do que já existe: arranjo novo, atalho novo.
          key={`${item.chave}-${colunas.flexBasis}`}
          testID={`atalho-${item.chave}`}
          accessibilityRole="button"
          accessibilityLabel={item.rotulo}
          onPress={item.aoTocar}
          style={({ pressed }) => [estilos.atalho, colunas, pressed && estilos.pressionado]}
        >
          <View
            testID={`bloco-do-atalho-${item.chave}`}
            style={[estilos.bloco, { backgroundColor: tema.cartaoFundo, borderColor: tema.cartaoBorda }]}
          >
            <Ionicons name={item.icone} size={22} color={tema.textoDestaque} />
          </View>
          <Texto
            variante="forte"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[estilos.nome, umaColuna ? estilos.nomeAoLado : estilos.nomeEmbaixo]}
          >
            {item.rotulo}
          </Texto>
        </Pressable>
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({
  // O respiro dos lados sai do espaço entre as colunas: o nome mais largo não encosta na margem dos cartões.
  atalhos: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 8,
    columnGap: 4,
    paddingHorizontal: 4,
  },
  atalho: { minHeight: ALVO_MINIMO, minWidth: ALVO_MINIMO, alignItems: 'center' },
  pressionado: { opacity: 0.7 },
  emLinha: { flexGrow: 1, flexBasis: 0, gap: 6 },
  duasColunas: { flexGrow: 1, flexBasis: '46%', gap: 6 },
  umaColuna: { flexGrow: 1, flexBasis: '100%', flexDirection: 'row', gap: 12 },
  bloco: {
    width: 54,
    height: 54,
    borderWidth: 1,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nome: { fontSize: 12 },
  nomeEmbaixo: { alignSelf: 'stretch', textAlign: 'center' },
  nomeAoLado: { flex: 1 },
})
