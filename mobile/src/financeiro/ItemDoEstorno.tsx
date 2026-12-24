import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Botao, LinhaDeRegistro } from '@/ui'

import type { ItemDeEstorno } from './consultasDeSaidas'
import { destinoDoEstorno } from './destinoDoRegistro'
import { textoDoAlvoDoEstorno } from './rotulos'
import { quemEQuando } from './SecoesDaSaida'

// O valor vem como a API manda; "Abrir o registro" leva ao detalhe do original pelo tipo dele (RF-160).
export function ItemDoEstorno({
  item,
  primeira,
  ultima,
}: {
  item: ItemDeEstorno
  primeira: boolean
  ultima: boolean
}) {
  const destino = destinoDoEstorno(item)

  return (
    <LinhaDeRegistro
      id={item.id}
      testID={`estorno-${item.id}`}
      primeira={primeira}
      ultima={ultima}
      titulo={textoDoAlvoDoEstorno(item.alvo_tipo)}
      detalhes={[
        [item.motivo_texto],
        ...(item.justificativa ? [[item.justificativa]] : []),
        [quemEQuando(item.registrado_por.nome, item.registrado_em)],
      ]}
      valor={reais(item.valor)}
    >
      {destino && (
        <View style={estilos.abrir}>
          <Botao
            rotulo={TEXTOS.abrirORegistro}
            variante="link"
            aoTocar={() => router.push(destino)}
            testID={`estorno-abrir-${item.id}`}
          />
        </View>
      )}
    </LinhaDeRegistro>
  )
}

const estilos = StyleSheet.create({ abrir: { alignItems: 'flex-start' } })
