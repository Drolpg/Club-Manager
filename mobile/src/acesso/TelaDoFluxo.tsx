import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'

import { Botao, Tela, Texto } from '@/ui'

// A moldura comum das telas do fluxo de acesso: título para o leitor de tela e conteúdo que rola com o
// teclado aberto. No Android 15 ou mais novo a janela não encolhe com o teclado: é o behavior="height" que
// mantém o fim da tela ao alcance da rolagem (RNF-21).
export function TelaDoFluxo({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <Tela semBarra>
      <KeyboardAvoidingView
        testID="fluxo-teclado"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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

/** O caminho de saída da tela, no pé, como os links da entrada. */
export function LinkDoFluxo(props: { rotulo: string; aoTocar: () => void; testID: string }) {
  return (
    <View style={estilos.link}>
      <Botao variante="link" {...props} />
    </View>
  )
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  conteudo: { flexGrow: 1, paddingVertical: 30, paddingHorizontal: 24, gap: 16 },
  link: { alignItems: 'center' },
})
