// O site abre de novo quando a sessão acaba, e a tela de entrar precisa dizer por quê. Fica só o sinal, nesta
// aba: nada de quem estava nela.
const CHAVE = 'club-manager:sessao-encerrada'

/** Sem armazenamento no navegador, a pessoa só deixa de ver o motivo. */
function tentar<T>(acao: () => T, semEle: T): T {
  try {
    return acao()
  } catch {
    return semEle
  }
}

export const marcarSessaoEncerrada = () => tentar(() => sessionStorage.setItem(CHAVE, '1'), undefined)

export const sessaoFoiEncerrada = () => tentar(() => sessionStorage.getItem(CHAVE) !== null, false)

export const esquecerSessaoEncerrada = () => tentar(() => sessionStorage.removeItem(CHAVE), undefined)
