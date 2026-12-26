import { useWindowDimensions } from 'react-native'

const FONTE_GRANDE = 1.3

/** Com a letra do sistema acima disto, o que fica fixo no alto tomaria a tela (RNF-21). */
export function useLetraGrande(): boolean {
  return useWindowDimensions().fontScale > FONTE_GRANDE
}
