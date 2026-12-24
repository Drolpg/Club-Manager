import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { diaEMesDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import type { CobrancasDoPainel } from '@/painel/consultas'
import { TEXTOS } from '@/textos'
import { Botao, Destaque, Texto } from '@/ui'

// Qual é a próxima quem diz é a API, no painel. O Pix está na tela da cobrança, que mostra o que ela ainda
// permite.
export function DestaqueDaProxima({ proxima }: { proxima: NonNullable<CobrancasDoPainel['proxima']> }) {
  const { tema } = useMarca()
  return (
    <Destaque
      rotulo={TEXTOS.proximaCobranca(diaEMesDaApi(proxima.vencimento))}
      valor={reais(proxima.valor)}
      centrado
      testID="proxima-cobranca"
    >
      <Texto variante="suave" style={[estilos.descricao, { color: tema.destaqueTextoSuave }]}>
        {proxima.descricao}
      </Texto>
      <View style={estilos.acao}>
        <Botao
          rotulo={TEXTOS.pagarComPix}
          variante="destaque"
          aoTocar={() => router.push({ pathname: '/cobranca/[id]', params: { id: proxima.id } })}
          testID="proxima-cobranca-pagar"
        />
      </View>
    </Destaque>
  )
}

const estilos = StyleSheet.create({
  descricao: { textAlign: 'center' },
  acao: { marginTop: 18 },
})
