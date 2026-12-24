// Fronteira falsa dos links que chegam do Android: o da intenção que criou a tarefa, lido pelo React Native,
// e o último recebido, que o expo-linking guarda até alguém limpar.
import * as Linking from 'expo-linking'

let ultimo: string | null = null
let ouvinte: ((evento: { url: string }) => void) | null = null

export function definirLinks(links: { daIntencao: string | null; ultimo: string | null }): void {
  ultimo = links.ultimo
  jest.spyOn(Linking, 'getInitialURL').mockImplementation(async () => links.daIntencao)
  jest.spyOn(Linking, 'getLinkingURL').mockImplementation(() => ultimo)
  jest.spyOn(Linking, 'clearInitialURL').mockImplementation(() => {
    ultimo = null
  })
}

export const ultimoLink = () => ultimo

/**
 * Passa a guardar quem ouve os links com o app aberto. Antes de abrir o app: o roteador copia o módulo na
 * primeira vez que o usa, e um `spyOn` na cópia dos testes não chega à dele.
 */
export function ouvirLinks(): void {
  Object.assign(jest.requireMock('expo-linking'), {
    addEventListener: (_tipo: string, novo: typeof ouvinte) => {
      ouvinte = novo
      return { remove: () => undefined }
    },
  })
}

/** O link tocado com o app aberto. */
export function receberLink(url: string): void {
  ultimo = url
  if (!ouvinte) throw new Error('O roteador ainda não ouve os links.')
  ouvinte({ url })
}
