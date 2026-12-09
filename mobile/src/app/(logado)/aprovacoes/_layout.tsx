import { Stack } from 'expo-router'

// Aberto direto por uma notificação, o detalhe fica sobre a lista: voltar leva a ela.
export const unstable_settings = { anchor: 'index' }

// A lista e o detalhe numa pilha dentro da aba; cada tela desenha o próprio cabeçalho.
export default function PilhaDasAprovacoes() {
  return <Stack screenOptions={{ headerShown: false }} />
}
