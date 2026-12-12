import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { dataDoInicio, horaDoInicio } from '@/formatos/data'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Selo, Texto } from '@/ui'

import type { EventoDoCalendario } from './agenda'
import { textoDaSituacaoDoEvento, tomDaSituacaoDoEvento } from './rotulos'

// Um evento tocável. No calendário mostra a hora e o local (o dia está no cabeçalho); na lista, a data, a
// hora, o local e a situação. O dia e a hora são recortados do texto da API.
export function ItemDoEvento({ item, modo }: { item: EventoDoCalendario; modo: 'calendario' | 'lista' }) {
  const { tema } = useMarca()
  const data = dataDoInicio(item.inicio)
  const hora = horaDoInicio(item.inicio)
  const linha =
    modo === 'calendario'
      ? TEXTOS.horaELocal(hora, item.local)
      : TEXTOS.dataHoraELocal(data, hora, item.local)
  const situacao = textoDaSituacaoDoEvento(item.situacao)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.titulo, TEXTOS.dataHoraELocal(data, hora, item.local), item.categoria_nome]
        .concat(modo === 'lista' || item.situacao === 'REALIZADO' ? [situacao] : [])
        .join(', ')}
      onPress={() => router.push({ pathname: '/evento/[id]', params: { id: item.id } })}
      style={[estilos.item, { borderColor: tema.borda }]}
      testID={`evento-${item.id}`}
    >
      <Texto variante="forte">{item.titulo}</Texto>
      <Texto>{linha}</Texto>
      <Texto variante="suave">{item.categoria_nome}</Texto>
      {modo === 'lista' && (
        <View>
          <Selo texto={situacao} tom={tomDaSituacaoDoEvento(item.situacao)} />
        </View>
      )}
      {modo === 'calendario' && item.situacao === 'REALIZADO' && (
        <View>
          <Selo texto={TEXTOS.realizado} tom="ok" />
        </View>
      )}
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  item: { minHeight: ALVO_MINIMO, borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
})
