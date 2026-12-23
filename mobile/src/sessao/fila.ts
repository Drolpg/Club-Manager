/**
 * Passos assíncronos em sequência: um começa quando o anterior termina, e a falha de um não trava os demais.
 */
export function criarFila() {
  let ultimo: Promise<unknown> = Promise.resolve()
  return <T>(passo: () => Promise<T>): Promise<T> => {
    const vez = ultimo.then(passo)
    ultimo = vez.catch(() => undefined)
    return vez
  }
}
