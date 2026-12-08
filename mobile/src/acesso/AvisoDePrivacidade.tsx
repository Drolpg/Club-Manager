import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Texto } from '@/ui'

// O aviso de privacidade do cadastro, inteiro e com o mesmo texto do site (RN-003).
export function AvisoDePrivacidade() {
  return (
    <View style={estilos.aviso} testID="aviso-de-privacidade">
      <Texto variante="subtitulo" accessibilityRole="header">
        {TEXTOS.avisoPrivacidadeTitulo}
      </Texto>
      {TEXTOS.avisoPrivacidade.map((paragrafo) => (
        <Texto key={paragrafo} variante="suave">
          {paragrafo}
        </Texto>
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({ aviso: { gap: 8 } })
