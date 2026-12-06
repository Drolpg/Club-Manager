import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Stack } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { ProvedorDaApi } from '@/api/ProvedorDaApi'
import { lerAmbiente } from '@/config/ambiente'
import { validarConfiguracao } from '@/config/configuracao'
import { ProvedorDeMarca, useMarca } from '@/marca/ProvedorDeMarca'
import { ProvedorDeSessao, useSessao } from '@/sessao/ProvedorDeSessao'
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
            <Navegacao />
          </ProvedorDeSessao>
        </ProvedorDeMarca>
      </QueryClientProvider>
    </ProvedorDaApi>
  )
}

// A área logada só existe com a sessão confirmada; fora dela, só a entrada. Nada aqui depende de cargo ou de
// papel de admin (RNF-12): todo usuário ativo vê as mesmas abas.
function Navegacao() {
  const { estado } = useSessao()
  if (estado !== 'DENTRO' && estado !== 'FORA') return <Abertura />
  const dentro = estado === 'DENTRO'
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={dentro}>
        <Stack.Screen name="(logado)" />
      </Stack.Protected>
      <Stack.Protected guard={!dentro}>
        <Stack.Screen name="entrar" />
      </Stack.Protected>
    </Stack>
  )
}

// Enquanto a sessão é conferida, só o fundo do tema, como a tela de abertura.
function Abertura() {
  const { tema } = useMarca()
  return <View testID="abertura" style={[estilos.abertura, { backgroundColor: tema.fundo }]} />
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
  abertura: { flex: 1 },
})
