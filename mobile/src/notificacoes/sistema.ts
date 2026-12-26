// Único ponto que toca as notificações do sistema (ADR-024). Sem o Firebase no build, ou fora do Android,
// nenhuma função toca a biblioteca. O token de push só passa pelo valor devolvido: nunca é guardado nem
// registrado em log.
import Constants from 'expo-constants'
import type * as ExpoNotifications from 'expo-notifications'
import { Platform } from 'react-native'

import { TEXTOS } from '@/textos'

type Biblioteca = typeof ExpoNotifications
export type EstadoDaPermissao = 'concedida' | 'pode_pedir' | 'bloqueada'

// Os mesmos IDs de canal do servidor.
export const CANAL_PEDEM_ACAO = 'pedem_acao'
export const CANAL_INFORMATIVOS = 'informativos'
// O Android não muda a vibração de um canal já criado, nem apagado e recriado com o mesmo ID. O servidor
// continua a mandar `pedem_acao`; sem esse canal no aparelho, o FCM usa o canal padrão do manifesto, que é
// este (`defaultChannel` no app.config.ts).
export const CANAL_PEDEM_ACAO_COM_VIBRACAO = 'pedem_acao_com_vibracao'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const NADA = () => undefined

export function pushDisponivel(): boolean {
  return Constants.expoConfig?.extra?.pushDisponivel === true && Platform.OS === 'android'
}

// A biblioteca só é carregada depois de confirmado o push: o build sem Firebase e os testes não a tocam.
function biblioteca(): Biblioteca {
  return require('expo-notifications') as Biblioteca
}

// O canal antigo que a pessoa desligou, ou em que ela mesma ligou a vibração, fica como está e continua a
// receber. Nos outros casos, o que vibra nasce com o destaque do antigo, que só é apagado depois.
async function criarCanalQueVibra(notificacoes: Biblioteca): Promise<void> {
  const { HIGH, NONE } = notificacoes.AndroidImportance
  const antigo = await notificacoes.getNotificationChannelAsync(CANAL_PEDEM_ACAO)
  if (antigo && (antigo.importance === NONE || antigo.enableVibrate)) return
  await notificacoes.setNotificationChannelAsync(CANAL_PEDEM_ACAO_COM_VIBRACAO, {
    name: TEXTOS.canalPedemAcao,
    importance: antigo?.importance ?? HIGH,
    enableVibrate: true,
  })
  if (antigo) await notificacoes.deleteNotificationChannelAsync(CANAL_PEDEM_ACAO)
}

// Criar de novo um canal que já existe não desfaz o que a pessoa ajustou nele: o Android só deixa mudar o
// nome.
export async function criarCanais(): Promise<void> {
  if (!pushDisponivel()) return
  const notificacoes = biblioteca()
  await criarCanalQueVibra(notificacoes)
  await notificacoes.setNotificationChannelAsync(CANAL_INFORMATIVOS, {
    name: TEXTOS.canalInformativos,
    importance: notificacoes.AndroidImportance.DEFAULT,
  })
}

export async function estadoDaPermissao(): Promise<EstadoDaPermissao> {
  if (!pushDisponivel()) return 'bloqueada'
  const { granted, canAskAgain } = await biblioteca().getPermissionsAsync()
  if (granted) return 'concedida'
  return canAskAgain ? 'pode_pedir' : 'bloqueada'
}

// No Android 13 ou mais, o sistema só aceita o pedido de permissão depois de existir um canal.
export async function pedirPermissao(): Promise<'concedida' | 'recusada'> {
  if (!pushDisponivel()) return 'recusada'
  await criarCanais()
  const { granted } = await biblioteca().requestPermissionsAsync()
  return granted ? 'concedida' : 'recusada'
}

function tokenNativo(token: ExpoNotifications.DevicePushToken): string | null {
  return token.type === 'android' && typeof token.data === 'string' ? token.data : null
}

export async function obterToken(): Promise<string | null> {
  if (!pushDisponivel()) return null
  try {
    return tokenNativo(await biblioteca().getDevicePushTokenAsync())
  } catch {
    return null
  }
}

// Apaga o token do aparelho no provedor: avisos enviados depois a ele são recusados. Sem rede, o pedido não
// chega ao provedor; quem chama repete quando a rede volta.
export async function esquecerToken(): Promise<void> {
  if (!pushDisponivel()) return
  try {
    await biblioteca().unregisterForNotificationsAsync()
  } catch {
    // Sem rede ou sem token: a saída segue, e o servidor desativa o aparelho com a sessão.
  }
}

// O ouvinte não pede o token de novo: a biblioteca já entrega o token trocado.
export function aoTrocarToken(aoTrocar: (token: string) => void): () => void {
  if (!pushDisponivel()) return NADA
  const inscricao = biblioteca().addPushTokenListener((token) => {
    const novo = tokenNativo(token)
    if (novo) aoTrocar(novo)
  })
  return () => inscricao.remove()
}

export function aoChegarComAppAberto(aoChegar: () => void): () => void {
  if (!pushDisponivel()) return NADA
  const inscricao = biblioteca().addNotificationReceivedListener(() => aoChegar())
  return () => inscricao.remove()
}

export function aoTocar(aoTocarNoAviso: (notificacaoId: string) => void): () => void {
  if (!pushDisponivel()) return NADA
  const inscricao = biblioteca().addNotificationResponseReceivedListener((resposta) => {
    const id = idDaNotificacao(resposta)
    if (id) aoTocarNoAviso(id)
  })
  return () => inscricao.remove()
}

// O toque que abriu o app fechado.
export async function ultimoToque(): Promise<string | null> {
  if (!pushDisponivel()) return null
  return idDaNotificacao(await biblioteca().getLastNotificationResponseAsync())
}

export async function esquecerUltimoToque(): Promise<void> {
  if (!pushDisponivel()) return
  await biblioteca().clearLastNotificationResponseAsync()
}

// Com o app aberto, o push só atualiza o número e a caixa (RF-160): nada de aviso, som ou selo.
export function naoMostrarComAppAberto(): void {
  if (!pushDisponivel()) return
  biblioteca().setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  })
}

export async function retirarDaBandeja(): Promise<void> {
  if (!pushDisponivel()) return
  await biblioteca().dismissAllNotificationsAsync()
}

function idValido(valor: unknown): string | null {
  return typeof valor === 'string' && UUID.test(valor) ? valor : null
}

// Do aviso, o app usa só o ID da notificação; o resto vem da API, com o token de acesso (RN-030).
export function idDaNotificacao(resposta: ExpoNotifications.NotificationResponse | null): string | null {
  if (!resposta) return null
  const { content, trigger } = resposta.notification.request
  const remota = trigger && 'remoteMessage' in trigger ? trigger.remoteMessage?.data : undefined
  return idValido(content.data?.notificacao_id) ?? idValido(remota?.notificacao_id)
}
