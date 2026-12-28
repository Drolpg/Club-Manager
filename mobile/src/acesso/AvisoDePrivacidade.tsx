import { TEXTOS } from '@/textos'
import { Cartao, Texto } from '@/ui'

import { PrivacidadeNoSite } from './PrivacidadeNoSite'

// O aviso de privacidade do cadastro, inteiro e com o mesmo texto do site (RN-003).
export function AvisoDePrivacidade() {
  return (
    <Cartao testID="aviso-de-privacidade">
      <Texto variante="subtitulo" accessibilityRole="header">
        {TEXTOS.avisoPrivacidadeTitulo}
      </Texto>
      {TEXTOS.avisoPrivacidade.map((paragrafo) => (
        <Texto key={paragrafo} variante="suave">
          {paragrafo}
        </Texto>
      ))}
      <PrivacidadeNoSite />
    </Cartao>
  )
}
