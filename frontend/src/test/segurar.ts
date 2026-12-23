import { vi } from 'vitest'

/**
 * Prende as respostas de um pedido ("MÉTODO /caminho") até o teste chamar `soltar`. Use depois de `simularApi`:
 * o pedido é registrado na hora, só a resposta espera. `vezes` limita quantas respostas ficam presas.
 */
export function segurar(pedido: string, vezes = Infinity) {
  const responder = globalThis.fetch
  const presas: (() => void)[] = []
  let faltam = vezes
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const resposta = responder(url, init)
    if (`${(init.method ?? 'GET').toUpperCase()} ${url.replace('/api/v1', '')}` === pedido && faltam > 0) {
      faltam -= 1
      await new Promise<void>((soltar) => {
        presas.push(soltar)
      })
    }
    return resposta
  })
  return {
    soltar() {
      faltam = 0
      for (const resolver of presas.splice(0)) resolver()
    },
  }
}
