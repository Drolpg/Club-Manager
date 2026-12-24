// Fronteira falsa dos links que chegam do Android: o da intenção que criou a tarefa, lido pelo React Native,
// e o último recebido, que o expo-linking guarda até alguém limpar.
import * as Linking from 'expo-linking'

let ultimo: string | null = null

export function definirLinks(links: { daIntencao: string | null; ultimo: string | null }): void {
  ultimo = links.ultimo
  jest.spyOn(Linking, 'getInitialURL').mockImplementation(async () => links.daIntencao)
  jest.spyOn(Linking, 'getLinkingURL').mockImplementation(() => ultimo)
  jest.spyOn(Linking, 'clearInitialURL').mockImplementation(() => {
    ultimo = null
  })
}

export const ultimoLink = () => ultimo
