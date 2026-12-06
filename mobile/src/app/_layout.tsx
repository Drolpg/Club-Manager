import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Slot } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { ProvedorDaApi } from '@/api/ProvedorDaApi'
import { lerAmbiente } from '@/config/ambiente'
import { validarConfiguracao } from '@/config/configuracao'
import { ProvedorDeMarca } from '@/marca/ProvedorDeMarca'
import { ProvedorDeSessao } from '@/sessao/ProvedorDeSessao'
import { TEXTOS } from '@/textos'

export default function Raiz() {
  // A configuração é conferida antes de qualquer provedor que fale com a API (RNF-22).
  const configuracao = validarConfiguracao(lerAmbiente())
  if (!configuracao.valida) return <ConfiguracaoInvalida />
  return <App endereco={configuracao.endereco} />
}

function App({ endereco }: { endereco: string }) {
  // Cache só em memória (ADR-025): nada de persistência no aparelho.
  const [cliente] = useState(() => new QueryClient())
  return (
    <ProvedorDaApi endereco={endereco}>
      <QueryClientProvider client={cliente}>
        {/* A marca fica acima da sessão: é pública e continua depois da saída. */}
        <ProvedorDeMarca>
          <ProvedorDeSessao>
            <Slot />
          </ProvedorDeSessao>
        </ProvedorDeMarca>
      </QueryClientProvider>
    </ProvedorDaApi>
  )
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
