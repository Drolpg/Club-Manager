// Fronteira falsa do armazenamento seguro: um mapa em memória, com falha de leitura sob encomenda.
export const guardado = new Map<string, string>()
export const leiturasQueFalham = new Set<string>()

export const armazenamentoSeguroFalso = {
  getItemAsync: jest.fn(async (chave: string) => {
    if (leiturasQueFalham.has(chave)) throw new Error('chave do sistema inválida')
    return guardado.get(chave) ?? null
  }),
  setItemAsync: jest.fn(async (chave: string, valor: string) => {
    guardado.set(chave, valor)
  }),
  deleteItemAsync: jest.fn(async (chave: string) => {
    guardado.delete(chave)
  }),
}

export function limparArmazenamento() {
  guardado.clear()
  leiturasQueFalham.clear()
}
