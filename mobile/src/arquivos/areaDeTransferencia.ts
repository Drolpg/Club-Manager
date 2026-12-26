// Fronteira da área de transferência do aparelho (RNF-17): só gravação marcada como sensível, sem leitura.
import * as Clipboard from 'expo-clipboard'

export async function copiarSensivel(texto: string): Promise<void> {
  await Clipboard.setStringAsync(texto, { android: { isSensitive: true } })
}
