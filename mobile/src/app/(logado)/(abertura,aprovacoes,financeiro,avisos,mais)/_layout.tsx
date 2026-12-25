import { Stack } from 'expo-router'

// A raiz de cada aba fica embaixo do que se abre nela: é aonde "Voltar" e o toque na aba ativa levam.
export const unstable_settings = {
  abertura: { anchor: 'index' },
  aprovacoes: { anchor: 'aprovacoes' },
  financeiro: { anchor: 'financeiro' },
  avisos: { anchor: 'notificacoes/index' },
  mais: { anchor: 'mais' },
}

// A pilha de uma aba. As telas desta pasta existem nas cinco: o item abre na aba em que a pessoa está, com a
// barra embaixo, e os endereços não mudam. Cada tela desenha o próprio cabeçalho.
export default function PilhaDaAba() {
  return <Stack screenOptions={{ headerShown: false }} />
}
