import { router } from 'expo-router'
import { Pressable, StyleSheet } from 'react-native'

import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Secao, Texto } from '@/ui'

// Os comunicados que apontam para o documento: cada título abre o comunicado, que tem tela própria (RF-167).
// É navegação: a API decide se o usuário ainda o pode ver.
export function ComunicadosQueIndexam({ comunicados }: { comunicados: { id: string; titulo: string }[] }) {
  if (comunicados.length === 0) return null
  return (
    <Secao titulo={TEXTOS.comunicadosQueIndexam}>
      {comunicados.map((comunicado) => (
        <Pressable
          key={comunicado.id}
          accessibilityRole="button"
          accessibilityLabel={comunicado.titulo}
          onPress={() => router.push({ pathname: '/comunicado/[id]', params: { id: comunicado.id } })}
          style={estilos.titulo}
          testID={`documento-comunicado-${comunicado.id}`}
        >
          <Texto>{comunicado.titulo}</Texto>
        </Pressable>
      ))}
    </Secao>
  )
}

const estilos = StyleSheet.create({ titulo: { minHeight: ALVO_MINIMO, justifyContent: 'center' } })
