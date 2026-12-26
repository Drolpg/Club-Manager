/**
 * O aviso entre as abas do site no mesmo navegador, que dividem a mesma sessão. Só diz que ela mudou, e nunca de
 * quem é: quem ouve pergunta à API.
 */
export type AvisoDeSessao = 'entrou' | 'saiu'

export const CANAL_DA_SESSAO = 'club-manager-sessao'

export interface CanalDaSessao {
  avisar: (aviso: AvisoDeSessao) => void
  fechar: () => void
}

/** Quem avisa não ouve o próprio aviso. Sem `BroadcastChannel`, resta a conferência ao voltar à aba. */
export function abrirCanalDaSessao(aoOuvir: (aviso: AvisoDeSessao) => void): CanalDaSessao {
  if (typeof BroadcastChannel === 'undefined') return { avisar: () => {}, fechar: () => {} }
  const canal = new BroadcastChannel(CANAL_DA_SESSAO)
  canal.onmessage = ({ data }: MessageEvent<unknown>) => {
    if (data === 'entrou' || data === 'saiu') aoOuvir(data)
  }
  return { avisar: (aviso) => canal.postMessage(aviso), fechar: () => canal.close() }
}

/** Carrega o site de novo, no Início: nada do que a página tinha em memória, nem um envio em curso, continua. */
export function recarregarNoInicio(): void {
  window.location.replace('/')
}
