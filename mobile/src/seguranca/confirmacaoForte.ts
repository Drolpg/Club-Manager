// Confirmação de quem segura o aparelho antes das ações sensíveis: biometria, com o PIN, o padrão ou a senha
// da tela como alternativa do próprio sistema (ADR-027). É um controle local: a API continua conferindo tudo,
// e nada daqui sai da memória (ADR-025, RNF-17).
import * as LocalAuthentication from 'expo-local-authentication'
import { AppState, type NativeEventSubscription } from 'react-native'

import { TEXTOS_DA_PROTECAO } from './textos'

const JANELA_DE_CONFIRMACAO_MS = 2 * 60 * 1000
const TOLERANCIA_EM_SEGUNDO_PLANO_MS = 30 * 1000

export type MotivoDaRecusa = 'semBloqueioDeTela' | 'cancelada' | 'falhou'

export class ErroDeConfirmacaoForte extends Error {
  constructor(readonly motivo: MotivoDaRecusa) {
    super(TEXTOS_DA_PROTECAO[motivo])
    this.name = 'ErroDeConfirmacaoForte'
  }
}

const MOTIVO_POR_ERRO: Partial<Record<LocalAuthentication.LocalAuthenticationError, MotivoDaRecusa>> = {
  not_enrolled: 'semBloqueioDeTela',
  passcode_not_set: 'semBloqueioDeTela',
  user_cancel: 'cancelada',
  system_cancel: 'cancelada',
  app_cancel: 'cancelada',
}

let ultima: { instante: number; nivel: LocalAuthentication.SecurityLevel } | null = null
let saiuEm: number | null = null
let assinatura: NativeEventSubscription | null = null
// Muda quando a sessão acaba: a confirmação que ainda estava aberta não vale para mais nada.
let sessao = 0

function esquecer() {
  ultima = null
  saiuEm = null
}

export function limparConfirmacaoForte() {
  esquecer()
  sessao += 1
}

/** A sessão de agora, para quem guarda uma ação e só a executa depois. */
export const sessaoDaConfirmacao = () => sessao

/** Só para os testes: além de limpar, deixa de acompanhar o estado do app. */
export function reiniciarConfirmacaoForte() {
  limparConfirmacaoForte()
  assinatura?.remove()
  assinatura = null
}

function acompanharSegundoPlano() {
  assinatura ??= AppState.addEventListener('change', (situacao) => {
    if (situacao !== 'active') {
      saiuEm ??= Date.now()
      return
    }
    if (saiuEm !== null && Date.now() - saiuEm > TOLERANCIA_EM_SEGUNDO_PLANO_MS) esquecer()
    saiuEm = null
  })
}

function aindaVale(nivel: LocalAuthentication.SecurityLevel): boolean {
  if (ultima === null || saiuEm !== null || ultima.nivel !== nivel) return false
  const passado = Date.now() - ultima.instante
  // Tempo negativo é relógio atrasado depois da confirmação: não estica a janela.
  return passado >= 0 && passado < JANELA_DE_CONFIRMACAO_MS
}

async function pedirAoSistema(): Promise<LocalAuthentication.LocalAuthenticationResult> {
  try {
    // Sem "cancelLabel": com a credencial de tela liberada, o Android não aceita botão negativo próprio.
    return await LocalAuthentication.authenticateAsync({
      promptMessage: TEXTOS_DA_PROTECAO.promptTitulo,
      promptDescription: TEXTOS_DA_PROTECAO.promptDescricao,
      disableDeviceFallback: false,
    })
  } catch {
    return { success: false, error: 'unknown' }
  }
}

/** Resolve quando quem segura o aparelho se confirmou; senão, rejeita com ErroDeConfirmacaoForte. */
export async function exigirConfirmacaoForte(): Promise<void> {
  acompanharSegundoPlano()
  const daSessao = sessao
  let nivel: LocalAuthentication.SecurityLevel
  try {
    nivel = await LocalAuthentication.getEnrolledLevelAsync()
  } catch {
    esquecer()
    throw new ErroDeConfirmacaoForte('falhou')
  }
  if (nivel === LocalAuthentication.SecurityLevel.NONE) {
    esquecer()
    throw new ErroDeConfirmacaoForte('semBloqueioDeTela')
  }
  if (daSessao !== sessao) throw new ErroDeConfirmacaoForte('cancelada')
  if (aindaVale(nivel)) return

  esquecer()
  const resultado = await pedirAoSistema()
  if (!resultado.success) {
    esquecer()
    throw new ErroDeConfirmacaoForte(MOTIVO_POR_ERRO[resultado.error] ?? 'falhou')
  }
  if (daSessao !== sessao) throw new ErroDeConfirmacaoForte('cancelada')
  // O próprio prompt pode levar o app ao segundo plano: a contagem recomeça daqui.
  saiuEm = null
  ultima = { instante: Date.now(), nivel }
}
