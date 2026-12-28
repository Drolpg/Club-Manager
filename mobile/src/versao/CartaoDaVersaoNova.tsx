import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao, Cartao, Texto } from '@/ui'

import { usePaginaDoAplicativo, useVersaoAdiada, useVersaoNova } from './versaoNova'

// O aviso do "Início". "Depois" o tira até a próxima versão; em "Mais", a linha continua (RF-202).
export function CartaoDaVersaoNova() {
  const nova = useVersaoNova()
  const { adiada, adiar } = useVersaoAdiada()
  const { abrir, falhou } = usePaginaDoAplicativo()
  if (!nova || adiada === undefined || nova.codigo <= adiada) return null
  return (
    <Cartao testID="cartao-versao-nova">
      <Texto variante="subtitulo" accessibilityRole="header">
        {TEXTOS.versaoNova.titulo}
      </Texto>
      <Texto>{TEXTOS.versaoNova.texto(nova.versao)}</Texto>
      {falhou && (
        <Texto variante="erro" accessibilityRole="alert">
          {TEXTOS.versaoNova.navegadorNaoAbriu}
        </Texto>
      )}
      <View style={estilos.botoes}>
        <Botao
          rotulo={TEXTOS.versaoNova.ver}
          aoTocar={() => void abrir()}
          testID="cartao-versao-nova-ver"
        />
        <Botao
          rotulo={TEXTOS.versaoNova.depois}
          variante="secundario"
          aoTocar={() => adiar(nova.codigo)}
          testID="cartao-versao-nova-depois"
        />
      </View>
    </Cartao>
  )
}

const estilos = StyleSheet.create({
  botoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})
