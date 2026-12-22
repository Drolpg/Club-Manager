import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native'

import { Tela, Texto } from '@/ui'

// A moldura comum das telas do fluxo de acesso: título para o leitor de tela e conteúdo que rola com o
// teclado aberto. No Android não há ajuste próprio: behavior="height" trava a altura medida quando o
// tamanho da fonte muda com o app aberto (RNF-21).
export function TelaDoFluxo({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <Tela>
      <KeyboardAvoidingView
        testID="fluxo-teclado"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={estilos.flex}
      >
        <ScrollView
          testID="fluxo-rolagem"
          style={estilos.flex}
          contentContainerStyle={estilos.conteudo}
          keyboardShouldPersistTaps="handled"
        >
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
  conteudo: { flexGrow: 1, padding: 24, gap: 16 },
})
