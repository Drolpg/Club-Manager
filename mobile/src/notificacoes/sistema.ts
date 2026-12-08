// Único ponto que toca as notificações do sistema (ADR-024). Sem o Firebase no build, ou fora do Android,
// nenhuma função toca a biblioteca. O token de push só passa pelo valor devolvido: nunca é guardado nem
// registrado em log.
import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

import { TEXTOS } from '@/textos'

// Os mesmos IDs de canal do servidor.
export const CANAL_PEDEM_ACAO = 'pedem_acao'
export const CANAL_INFORMATIVOS = 'informativos'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function pushDisponivel(): boolean {
  return Constants.expoConfig?.extra?.pushDisponivel === true && Platform.OS === 'android'
}

// Criar de novo um canal que já existe não desfaz o que a pessoa ajustou nele: o Android só deixa mudar o
// nome.
export async function criarCanais(): Promise<void> {
  if (!pushDisponivel()) return
  await Notifications.setNotificationChannelAsync(CANAL_PEDEM_ACAO, {
    name: TEXTOS.canalPedemAcao,
    importance: Notifications.AndroidImportance.HIGH,
  })
  await Notifications.setNotificationChannelAsync(CANAL_INFORMATIVOS, {
    name: TEXTOS.canalInformativos,
    importance: Notifications.AndroidImportance.DEFAULT,
  })
}

// No Android 13 ou mais, o sistema só aceita o pedido de permissão depois de existir um canal.
export async function pedirPermissao(): Promise<'concedida' | 'recusada'> {
  if (!pushDisponivel()) return 'recusada'
  await criarCanais()
  const { granted } = await Notifications.requestPermissionsAsync()
  return granted ? 'concedida' : 'recusada'
}

export async function obterToken(): Promise<string | null> {
  if (!pushDisponivel()) return null
  try {
    const token = await Notifications.getDevicePushTokenAsync()
    return token.type === 'android' && typeof token.data === 'string' ? token.data : null
  } catch {
    return null
  }
}

// Apaga o token do aparelho no provedor: avisos enviados depois a ele são recusados.
export async function esquecerToken(): Promise<void> {
  if (!pushDisponivel()) return
  try {
    await Notifications.unregisterForNotificationsAsync()
  } catch {
    // Sem rede ou sem token: a saída segue, e o servidor desativa o aparelho com a sessão.
  }
}

function idValido(valor: unknown): string | null {
  return typeof valor === 'string' && UUID.test(valor) ? valor : null
}

// Do aviso, o app usa só o ID da notificação; o resto vem da API, com o token de acesso (RN-030).
export function idDaNotificacao(resposta: Notifications.NotificationResponse | null): string | null {
  if (!resposta) return null
  const { content, trigger } = resposta.notification.request
  const remota = trigger && 'remoteMessage' in trigger ? trigger.remoteMessage?.data : undefined
  return idValido(content.data?.notificacao_id) ?? idValido(remota?.notificacao_id)
}
