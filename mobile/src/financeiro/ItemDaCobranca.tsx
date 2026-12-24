import { router } from 'expo-router'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'

import { dataDaApi, diaEMesDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, LinhaDoCartao, Selo, Texto } from '@/ui'

import type { ItemDeCobranca } from './consultas'
import { textoDaSituacaoDaCobranca, tomDaSituacaoDaCobranca } from './rotulos'

// Acima disto, o selo tomaria o lugar da descrição: o valor e ele descem para baixo dela (RNF-21).
const FONTE_GRANDE = 1.3

// "venceu" só quando a API diz que está atrasada: comparar a data com hoje seria decidir no app (RNF-16).
function vencimentoCurto({ situacao, vencimento }: ItemDeCobranca): string {
  const dia = diaEMesDaApi(vencimento)
  if (situacao === 'ATRASADA') return TEXTOS.venceuDia(dia)
  return situacao === 'ABERTA' ? TEXTOS.venceDia(dia) : dia
}

function vencimentoLido({ situacao, vencimento }: ItemDeCobranca): string {
  const data = dataDaApi(vencimento)
  return situacao === 'ATRASADA' ? TEXTOS.venceuEm(data) : TEXTOS.venceEm(data)
}

interface Props {
  item: ItemDeCobranca
  mostrarDevedor: boolean
  primeira: boolean
  ultima: boolean
}

export function ItemDaCobranca({ item, mostrarDevedor, primeira, ultima }: Props) {
  const { tema } = useMarca()
  const { fontScale } = useWindowDimensions()
  const embaixo = fontScale > FONTE_GRANDE
  const situacao = textoDaSituacaoDaCobranca(item.situacao)
  const valor = reais(item.valor)
  // O rótulo do botão reúne todos os dados do item para o leitor de tela (RNF-21).
  const rotulo = [
    item.descricao,
    ...(mostrarDevedor ? [item.devedor.nome] : []),
    item.categoria_nome,
    valor,
    vencimentoLido(item),
    TEXTOS.seloDeSituacao(situacao),
  ].join(', ')

  return (
    <LinhaDoCartao primeira={primeira} ultima={ultima} testID={`linha-${item.id}`}>
      <Pressable
        testID={`cobranca-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={rotulo}
        onPress={() => router.push({ pathname: '/cobranca/[id]', params: { id: item.id } })}
        style={({ pressed }) => [
          estilos.item,
          embaixo ? estilos.empilhado : estilos.emLinha,
          !primeira && [estilos.divisoria, { borderTopColor: tema.cartaoBorda }],
          pressed && estilos.pressionado,
        ]}
      >
        <View style={!embaixo && estilos.meio}>
          <Texto>{item.descricao}</Texto>
          {mostrarDevedor && <Texto variante="suave">{item.devedor.nome}</Texto>}
          <View style={estilos.detalhe}>
            <Texto variante="suave">{item.categoria_nome}</Texto>
            <Texto variante="suave">{` · ${vencimentoCurto(item)}`}</Texto>
          </View>
        </View>
        <View style={embaixo ? estilos.empilhado : estilos.direita}>
          <Texto variante="numero" numberOfLines={1} adjustsFontSizeToFit>
            {valor}
          </Texto>
          <Selo
            texto={situacao}
            tom={tomDaSituacaoDaCobranca(item.situacao)}
            rotulo={TEXTOS.seloDeSituacao(situacao)}
          />
        </View>
      </Pressable>
    </LinhaDoCartao>
  )
}

const estilos = StyleSheet.create({
  item: { minHeight: ALVO_MINIMO, minWidth: ALVO_MINIMO, paddingVertical: 12 },
  emLinha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  empilhado: { flexDirection: 'column', alignItems: 'flex-start', gap: 6 },
  divisoria: { borderTopWidth: 1 },
  pressionado: { opacity: 0.85 },
  meio: { flex: 1 },
  detalhe: { flexDirection: 'row', flexWrap: 'wrap' },
  direita: { flexShrink: 0, maxWidth: '50%', alignItems: 'flex-end', gap: 2 },
})
