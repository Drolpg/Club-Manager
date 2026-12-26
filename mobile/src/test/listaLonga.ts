// Uma lista virtualizada só sabe o que está perto da tela pelas medidas, que no teste ninguém manda.
import { act, fireEvent, screen } from '@testing-library/react-native'

const TELA = 700
const LINHA = 70

const montadas = (linha: RegExp) => screen.queryAllByTestId(linha)

/** Os testIDs das linhas montadas agora, na ordem em que o leitor de tela as percorre. */
export const linhasMontadas = (linha: RegExp) =>
  montadas(linha).map((elemento) => elemento.props.testID as string)

/** Mede a lista e rola até a posição, como o aparelho faria; `ordem` diz a posição de cada linha. */
export async function rolarPara(lista: string, linha: RegExp, ordem: readonly string[], topo: number) {
  const altura = ordem.length * LINHA
  const medir = async () => {
    for (const elemento of montadas(linha)) {
      const y = ordem.indexOf(elemento.props.testID as string) * LINHA
      await fireEvent(elemento, 'layout', {
        nativeEvent: { layout: { x: 0, y, width: 360, height: LINHA } },
      })
    }
  }
  const rolagem = () => screen.getByTestId(lista)
  await fireEvent(rolagem(), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 360, height: TELA } },
  })
  await fireEvent(rolagem(), 'contentSizeChange', 360, altura)
  await medir()
  await fireEvent.scroll(rolagem(), {
    nativeEvent: {
      contentOffset: { x: 0, y: topo },
      contentSize: { width: 360, height: altura },
      layoutMeasurement: { width: 360, height: TELA },
    },
  })
  // A lista monta as próximas linhas em lotes, depois de uma espera curta.
  await act(async () => void (await jest.advanceTimersByTimeAsync(80)))
  await medir()
}

/** Rola da primeira à última linha, e devolve tudo o que apareceu e o máximo montado de uma vez. */
export async function percorrer(lista: string, linha: RegExp, ordem: readonly string[]) {
  const vistas: string[] = []
  let maximo = 0
  const anotar = () => {
    const agora = linhasMontadas(linha)
    maximo = Math.max(maximo, agora.length)
    for (const testID of agora) if (!vistas.includes(testID)) vistas.push(testID)
  }
  anotar()
  for (let topo = 0; topo <= ordem.length * LINHA; topo += TELA / 2) {
    await rolarPara(lista, linha, ordem, topo)
    anotar()
  }
  return { vistas, maximo }
}
