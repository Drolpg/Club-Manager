import { createContext } from 'react'
import type { HostInstance } from 'react-native'

/** O que a rolagem de uma tela, simples ou de lista, precisa oferecer. */
interface AreaQueRola {
  getNativeScrollRef: () => HostInstance | null
  getInnerViewRef: () => HostInstance | null
  scrollTo: (destino: { y: number; animated: boolean }) => void
}

/** A rolagem em que um quadro da tela está: quem abre no meio dela pode pedir para aparecer inteiro. */
export const RolagemDaTela = createContext<() => AreaQueRola | null | undefined>(() => null)

const FOLGA = 16

const medir = (vista: HostInstance) =>
  new Promise<{ alto: number; fim: number }>((pronto) => {
    vista.measureInWindow((_x, y, _largura, altura) => pronto({ alto: y, fim: y + altura }))
  })

/** Rola só o que falta para o quadro caber na área à vista; o maior que ela fica com o começo no alto. */
export async function mostrarInteiro(rolagem: AreaQueRola | null | undefined, quadro: HostInstance) {
  const area = rolagem?.getNativeScrollRef()
  const conteudo = rolagem?.getInnerViewRef()
  if (!rolagem || !area || !conteudo) return
  const [aVista, tudo, dele] = await Promise.all([medir(area), medir(conteudo), medir(quadro)])
  const falta = Math.min(dele.fim + FOLGA - aVista.fim, dele.alto - aVista.alto)
  if (falta > 0) rolagem.scrollTo({ y: aVista.alto - tudo.alto + falta, animated: true })
}
