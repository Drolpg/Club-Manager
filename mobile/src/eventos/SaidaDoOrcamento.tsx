import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { textoDaSituacaoDaSaida } from '@/financeiro/rotulos'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Botao, Cartao, Texto } from '@/ui'

import { useSaidaDoEvento } from './consultas'

// A saída do orçamento, quando já existe: os valores vêm prontos da API, sem conta no app.
export function SaidaDoOrcamento({ eventoId }: { eventoId: string }) {
  const saidas = useSaidaDoEvento(eventoId, true)
  const saida = saidas.data?.itens[0]
  if (!saida) return null
  return (
    <Cartao testID="evento-saida">
      <View style={estilos.saida}>
        <Texto variante="forte">{TEXTOS.saidaComSituacao(textoDaSituacaoDaSaida(saida.situacao))}</Texto>
        <Texto>{TEXTOS.aprovadoValor(reais(saida.valor_aprovado))}</Texto>
        <Texto>{TEXTOS.enviadoValor(reais(saida.total_enviado))}</Texto>
      </View>
      <Botao
        rotulo={TEXTOS.abrirASaida}
        variante="secundario"
        aoTocar={() => router.push({ pathname: '/saida/[id]', params: { id: saida.id } })}
        testID="evento-abrir-saida"
      />
    </Cartao>
  )
}

const estilos = StyleSheet.create({ saida: { gap: 4 } })
