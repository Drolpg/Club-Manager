// Único ponto que toca a biblioteca de login do Google (versão gratuita, adendo 1 da ADR-022). A credencial
// só passa pelo valor devolvido: nunca é guardada nem registrada.
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin'

export type ResultadoDoGoogle =
  | { tipo: 'credencial'; credencial: string; nome?: string }
  | { tipo: 'cancelado' }
  | { tipo: 'indisponivel' }

// O client id web vem da API em tempo de execução; o público da credencial é ele (ADR-023).
export function configurar(webClientId: string): void {
  GoogleSignin.configure({ webClientId })
}

export async function disponivel(): Promise<boolean> {
  try {
    return await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: false })
  } catch {
    return false
  }
}

export async function entrar(): Promise<ResultadoDoGoogle> {
  try {
    const resposta = await GoogleSignin.signIn()
    if (!isSuccessResponse(resposta)) return { tipo: 'cancelado' }
    const credencial = resposta.data.idToken
    if (!credencial) return { tipo: 'indisponivel' }
    // O nome da conta só preenche o campo vazio do cadastro; quem decide o cadastro é a API.
    const nome = resposta.data.user?.name
    return nome ? { tipo: 'credencial', credencial, nome } : { tipo: 'credencial', credencial }
  } catch (erro) {
    if (isErrorWithCode(erro) && erro.code === statusCodes.SIGN_IN_CANCELLED) return { tipo: 'cancelado' }
    return { tipo: 'indisponivel' }
  }
}

// Desfaz a escolha de conta: a próxima entrada pelo Google, de qualquer pessoa, pergunta a conta de novo.
export async function desfazer(): Promise<void> {
  try {
    await GoogleSignin.signOut()
  } catch {
    // Sem escolha de conta ativa não há o que desfazer.
  }
}
