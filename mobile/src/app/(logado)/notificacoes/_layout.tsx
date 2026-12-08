import { Stack } from 'expo-router'

// A caixa e a notificação aberta numa pilha dentro da aba; cada tela desenha o próprio cabeçalho.
export default function PilhaDasNotificacoes() {
  return <Stack screenOptions={{ headerShown: false }} />
}
