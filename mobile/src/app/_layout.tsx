import { Slot } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'

import { lerAmbiente } from '@/config/ambiente'
import { validarConfiguracao } from '@/config/configuracao'
import { TEXTOS } from '@/textos'

export default function Raiz() {
  // A configuração é conferida antes de qualquer provedor que fale com a API (RNF-22).
  const configuracao = validarConfiguracao(lerAmbiente())
  if (!configuracao.valida) return <ConfiguracaoInvalida />
  return <Slot />
}

function ConfiguracaoInvalida() {
  return (
    <View style={estilos.centro} accessibilityRole="alert">
      <Text style={estilos.titulo}>{TEXTOS.configuracaoInvalidaTitulo}</Text>
      <Text>{TEXTOS.configuracaoInvalidaTexto}</Text>
    </View>
  )
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  titulo: { fontSize: 20, fontWeight: '700' },
})
