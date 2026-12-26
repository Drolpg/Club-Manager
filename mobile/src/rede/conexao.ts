// Saber se há rede (RF-171). O NetInfo alimenta o onlineManager do TanStack Query: sem rede, as consultas
// pausam e mantêm o que já foi carregado. Só "sem conexão" confirmado conta; desconhecido não bloqueia nada.
import NetInfo from '@react-native-community/netinfo'
import { onlineManager } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'

export function ligarConexaoAoCache(): void {
  onlineManager.setEventListener((definirConectado) =>
    NetInfo.addEventListener((estado) => definirConectado(estado.isConnected !== false)),
  )
}

const assinar = (avisar: () => void) => onlineManager.subscribe(avisar)
const conectadoAgora = () => onlineManager.isOnline()

export function useConectado(): boolean {
  return useSyncExternalStore(assinar, conectadoAgora)
}
