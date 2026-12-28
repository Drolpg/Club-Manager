// Quando a sessão acaba, a tela de entrar precisa dizer por quê, também a quem recarrega a página. Fica só um
// sinal, nesta aba: "aberta" enquanto há alguém nela, "encerrada" até a tela de entrar dizer. Nada de quem
// era.
const CHAVE = 'club-manager:sessao'

/** Sem armazenamento no navegador, a pessoa só deixa de ver o motivo. */
function tentar<T>(acao: () => T, semEle: T): T {
  try {
    return acao()
  } catch {
    return semEle
  }
}

type Sinal = 'aberta' | 'encerrada'

const esta = (sinal: Sinal) => tentar(() => sessionStorage.getItem(CHAVE) === sinal, false)

const marcar = (sinal: Sinal) => tentar(() => sessionStorage.setItem(CHAVE, sinal), undefined)

export const marcarSessaoAberta = () => marcar('aberta')

export const marcarSessaoEncerrada = () => marcar('encerrada')

/** O site abriu sem ninguém logado. Só foi um encerramento se havia alguém nesta aba, e ninguém saiu. */
export function encerrarSeEstavaAberta(): void {
  if (esta('aberta')) marcarSessaoEncerrada()
}

export const sessaoFoiEncerrada = () => esta('encerrada')

/** A tela de entrar já disse o motivo, ou a pessoa saiu porque quis. */
export const esquecerSinalDaSessao = () => tentar(() => sessionStorage.removeItem(CHAVE), undefined)
