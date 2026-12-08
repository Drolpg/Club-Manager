import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { useNotificacoes } from './ProvedorDeNotificacoes'

// O pedido de permissão só acontece por um toque em "Ativar", nunca na abertura nem no login (RF-157).
export function CartaoDePermissao() {
  const { tema } = useMarca()
  const { cartaoVisivel, dispensarCartao, pedir } = useNotificacoes()
  if (!cartaoVisivel) return null
  return (
    <View
      testID="cartao-permissao"
      style={[estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      <Texto variante="subtitulo" accessibilityRole="header">
        {TEXTOS.cartaoPermissaoTitulo}
      </Texto>
      <Texto>{TEXTOS.cartaoPermissaoTexto}</Texto>
      <View style={estilos.botoes}>
        <Botao rotulo={TEXTOS.ativar} aoTocar={() => void pedir()} testID="cartao-permissao-ativar" />
        <Botao
          rotulo={TEXTOS.agoraNao}
          variante="secundario"
          aoTocar={dispensarCartao}
          testID="cartao-permissao-agora-nao"
        />
      </View>
    </View>
  )
}

const estilos = StyleSheet.create({
  cartao: { alignSelf: 'stretch', borderWidth: 1, borderRadius: 8, padding: 16, gap: 8 },
  botoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})
