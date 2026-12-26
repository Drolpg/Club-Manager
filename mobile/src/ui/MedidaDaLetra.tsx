import { useWindowDimensions, View } from 'react-native'

// Com a letra do sistema mudada e o app à vista, o React Native 0.88 guarda a escala nova, mas só refaz as
// medidas quando algo muda de tamanho: sem isto, os textos ficam com a medida antiga até a próxima tela. Esta
// vista, sem altura e fora do fluxo, muda de largura com a letra, e a tela inteira é medida de novo, uma vez.
export function MedidaDaLetra() {
  const { fontScale } = useWindowDimensions()
  return <View testID="medida-da-letra" style={{ position: 'absolute', height: 0, width: fontScale }} />
}
