// Os caminhos de saída das telas do fluxo de acesso.
import { router } from 'expo-router'

// Levar à entrada tira o grupo do fluxo da pilha: o estado dele, com o token do link, é desmontado. Volta à
// entrada que já está na pilha, sem empilhar outra; aberta sem ela, a entrada toma o lugar do fluxo.
export function levarAEntrada(): void {
  router.dismissTo('/entrar')
}

// "Voltar" leva à tela anterior; sem uma, à entrada.
export function voltar(): void {
  if (router.canGoBack()) router.back()
  else levarAEntrada()
}
