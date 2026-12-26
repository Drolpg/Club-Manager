import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Botao, Destaque, Texto } from '@/ui'
import { useMarca } from '@/marca/ProvedorDeMarca'

import type { CobrancasDoPainel } from './consultas'

const textos = TEXTOS.destaque

const abrirMinhas = () => router.dismissTo({ pathname: '/financeiro', params: { opcao: 'minhas' } })

// O número principal de quem não lê a gestão. "Em dia" só quando a API não conta nada em aberto nem
// atrasado: a próxima a vencer sozinha não diz isso.
export function DestaqueDasMinhasCobrancas({ cobrancas }: { cobrancas: CobrancasDoPainel }) {
  const { tema } = useMarca()
  const { proxima, atrasadas, em_aberto: emAberto } = cobrancas
  if (proxima) {
    return (
      <Destaque
        rotulo={textos.proximaCobranca(dataDaApi(proxima.vencimento))}
        valor={reais(proxima.valor)}
        testID="destaque"
      >
        <Texto variante="suave" style={{ color: tema.destaqueTextoSuave }}>
          {proxima.descricao}
        </Texto>
        <View style={estilos.acao}>
          <Botao
            rotulo={textos.abrirCobranca}
            variante="destaque"
            aoTocar={() => router.push({ pathname: '/cobranca/[id]', params: { id: proxima.id } })}
          />
        </View>
      </Destaque>
    )
  }
  const pendente = atrasadas.quantidade > 0 ? atrasadas : emAberto.quantidade > 0 ? emAberto : null
  return (
    <Destaque
      rotulo={
        pendente === null
          ? textos.semCobranca
          : pendente === atrasadas
            ? textos.atrasadas
            : textos.emAberto
      }
      valor={pendente === null ? textos.emDia : reais(pendente.total)}
      testID="destaque"
    >
      <View style={estilos.acao}>
        <Botao rotulo={textos.verCobrancas} variante="destaque" aoTocar={abrirMinhas} />
      </View>
    </Destaque>
  )
}

const estilos = StyleSheet.create({ acao: { marginTop: 14 } })
