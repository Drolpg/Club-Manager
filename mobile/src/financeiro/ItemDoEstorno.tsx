import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import type { ItemDeEstorno } from './consultasDeSaidas'
import { destinoDoEstorno } from './destinoDoRegistro'
import { textoDoAlvoDoEstorno } from './rotulos'
import { quemEQuando } from './SecoesDaSaida'

// O valor vem como a API manda; "Abrir o registro" leva ao detalhe do original pelo tipo dele (RF-160).
export function ItemDoEstorno({ item }: { item: ItemDeEstorno }) {
  const { tema } = useMarca()
  const destino = destinoDoEstorno(item)

  return (
    <View
      testID={`estorno-${item.id}`}
      style={[estilos.item, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      <Texto variante="forte">{textoDoAlvoDoEstorno(item.alvo_tipo)}</Texto>
      <Texto>{reais(item.valor)}</Texto>
      <Texto>{item.motivo_texto}</Texto>
      {item.justificativa ? <Texto variante="suave">{item.justificativa}</Texto> : null}
      <Texto variante="suave">{quemEQuando(item.registrado_por.nome, item.registrado_em)}</Texto>
      {destino && (
        <Botao
          rotulo={TEXTOS.abrirORegistro}
          variante="secundario"
          aoTocar={() => router.push(destino)}
          testID={`estorno-abrir-${item.id}`}
        />
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  item: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
})
