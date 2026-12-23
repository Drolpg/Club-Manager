import { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'

import { lerQrCodeSvg } from './qrcode'

export function QrCodePix({ svg }: { svg: string }) {
  const geometria = useMemo(() => lerQrCodeSvg(svg), [svg])
  if (!geometria) return null
  const modulo = Math.max(2, Math.floor(200 / geometria.tamanho))
  const lado = modulo * geometria.tamanho
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={TEXTOS.rotuloQrCodePix}
      testID="qrcode-pix"
      style={[estilos.quadro, { width: lado, height: lado }]}
    >
      {/* Só desenho: quem lê a tela recebe a imagem com o rótulo, não as centenas de faixas. */}
      <View importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        {geometria.faixas.map((faixa) => (
          <View
            key={`${faixa.y}-${faixa.x}`}
            style={{
              position: 'absolute',
              left: faixa.x * modulo,
              top: faixa.y * modulo,
              width: faixa.largura * modulo,
              height: modulo,
              backgroundColor: '#000000',
            }}
          />
        ))}
      </View>
    </View>
  )
}

const estilos = StyleSheet.create({
  quadro: {
    backgroundColor: '#ffffff',
    alignSelf: 'center',
    overflow: 'hidden',
  },
})
