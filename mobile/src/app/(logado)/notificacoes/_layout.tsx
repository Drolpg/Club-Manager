import { Stack } from 'expo-router'

// Aberta direto por um toque no push, a notificação fica sobre a caixa: voltar leva a ela.
export const unstable_settings = { initialRouteName: 'index' }

// A caixa e a notificação aberta numa pilha dentro da aba; cada tela desenha o próprio cabeçalho.
export default function PilhaDasNotificacoes() {
  return <Stack screenOptions={{ headerShown: false }} />
}
