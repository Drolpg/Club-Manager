// Fronteiras falsas da proteção do aparelho: a autenticação do sistema e o bloqueio de captura de tela.
type Resultado = { success: true } | { success: false; error: string }
type Responder = () => Promise<Resultado>

export const NIVEL = { NENHUM: 0, SEGREDO: 1, BIOMETRIA_FRACA: 2, BIOMETRIA_FORTE: 3 } as const

const confirmar: Responder = async () => ({ success: true })

let nivel: number = NIVEL.BIOMETRIA_FORTE
let responder = confirmar
let falhaNoNivel: Error | null = null

/** As opções de cada pedido de confirmação feito ao sistema. */
export const pedidosDeConfirmacao: Record<string, unknown>[] = []

export const autenticacaoFalsa = {
  __esModule: true,
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: async () => {
    if (falhaNoNivel) throw falhaNoNivel
    return nivel
  },
  authenticateAsync: (opcoes: Record<string, unknown>) => {
    pedidosDeConfirmacao.push(opcoes)
    return responder()
  },
}

export function definirNivel(novo: number) {
  nivel = novo
}

export function falharAoLerONivel() {
  falhaNoNivel = new Error('falha nativa')
}

export function recusarConfirmacao(erro: string) {
  responder = async () => ({ success: false, error: erro })
}

export function quebrarConfirmacao() {
  responder = async () => {
    throw new Error('falha nativa')
  }
}

export function aceitarConfirmacao() {
  responder = confirmar
}

/** O prompt do sistema fica aberto até a função devolvida ser chamada. */
export function segurarConfirmacao(): (resultado?: Resultado) => void {
  let resolver: (resultado: Resultado) => void = () => undefined
  const pendente = new Promise<Resultado>((ok) => (resolver = ok))
  responder = () => pendente
  return (resultado = { success: true }) => resolver(resultado)
}

/** As chaves com bloqueio de captura ativo agora. */
export const capturasBloqueadas = new Set<string>()

export const capturaFalsa = {
  __esModule: true,
  preventScreenCaptureAsync: async (chave = 'default') => {
    capturasBloqueadas.add(chave)
  },
  allowScreenCaptureAsync: async (chave = 'default') => {
    capturasBloqueadas.delete(chave)
  },
}

export function reiniciarProtecaoFalsa() {
  nivel = NIVEL.BIOMETRIA_FORTE
  responder = confirmar
  falhaNoNivel = null
  pedidosDeConfirmacao.length = 0
  capturasBloqueadas.clear()
}
