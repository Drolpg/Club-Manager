import type { ReactNode } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native'

import { Tela, Texto } from '@/ui'

// A moldura comum das telas do fluxo de acesso: título para o leitor de tela e conteúdo que rola com o
// teclado aberto.
export function TelaDoFluxo({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <Tela>
      <KeyboardAvoidingView behavior="height" style={estilos.flex}>
        <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
          <Texto variante="titulo" accessibilityRole="header">
            {titulo}
          </Texto>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  conteudo: { padding: 24, gap: 16 },
})
