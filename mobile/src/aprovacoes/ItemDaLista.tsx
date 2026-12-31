import { router } from 'expo-router'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'

import { diasDesde } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { dataCurta } from '@/notificacoes/caixa'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Cartao, DesenhoDeBotao, Selo, Texto } from '@/ui'

import type { ItemDaLista as Item } from './consultas'
import { textoDaSituacao, tomDaSituacao } from './rotulos'

// Acima disto, o valor tomaria o lugar do título: desce para baixo dele (RNF-21).
const FONTE_GRANDE = 1.3

type Destaque = 'cheio' | 'neutro' | 'compacto'

// Os dois primeiros da fila, na ordem da API, pedem a decisão com mais força; a posição é só desenho.
const DESTAQUE_POR_POSICAO: readonly Destaque[] = ['cheio', 'neutro']

interface Props {
  item: Item
  /** O lugar na fila; sem ele, o item é o de "Todas", com a situação e a última mudança. */
  posicao?: number
}

export function ItemDaLista({ item, posicao }: Props) {
  const naFila = posicao !== undefined
  const destaque = naFila ? (DESTAQUE_POR_POSICAO[posicao] ?? 'compacto') : 'compacto'
  // O rótulo do botão traz tudo, inclusive a situação: no Android, o selo dentro do botão ficaria de fora.
  const rotulo = [
    item.resumo,
    item.tipo_nome,
    item.solicitante.nome,
    ...(item.setor_nome ? [TEXTOS.setorDoPedido(item.setor_nome)] : []),
    ...(item.valor !== null ? [reais(item.valor)] : []),
    ...(naFila ? [] : [TEXTOS.seloDeSituacao(textoDaSituacao(item.situacao))]),
    naFila
      ? TEXTOS.aguardandoDesde(dataCurta(item.aguardando_desde))
      : TEXTOS.atualizadaEm(dataCurta(item.atualizada_em)),
  ].join(', ')
  return (
    <Pressable
      testID={`solicitacao-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={() =>
        router.push({ pathname: '/solicitacao/[id]', params: { id: item.id } })
      }
      style={({ pressed }) => [estilos.item, pressed && estilos.pressionado]}
    >
      <Cartao>
        {destaque === 'compacto' ? (
          <Compacto item={item} naFila={naFila} />
        ) : (
          <ParaDecidir item={item} cheio={destaque === 'cheio'} />
        )}
      </Cartao>
    </Pressable>
  )
}

function ParaDecidir({ item, cheio }: { item: Item; cheio: boolean }) {
  return (
    <View>
      <View style={estilos.selos}>
        <Selo texto={item.tipo_nome} tom="marca" />
        {/* É a API que diz se a espera passou do prazo; a de antes não dizia, e o selo fica neutro. */}
        <Selo
          texto={TEXTOS.haDias(diasDesde(item.aguardando_desde))}
          tom={item.parada ? 'aviso' : 'neutro'}
        />
      </View>
      <Texto variante="cartao" style={cheio ? estilos.tituloDoCheio : estilos.tituloDoNeutro}>
        {item.resumo}
      </Texto>
      {item.valor !== null && (
        <Texto
          variante={cheio ? 'valor' : 'numero'}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={!cheio && estilos.valorDoNeutro}
        >
          {reais(item.valor)}
        </Texto>
      )}
      <Texto variante="suave">
        {[item.solicitante.nome, item.setor_nome].filter(Boolean).join(' · ')}
      </Texto>
      <View style={cheio ? estilos.acaoDoCheio : estilos.acaoDoNeutro}>
        <DesenhoDeBotao
          rotulo={TEXTOS.analisar}
          variante={cheio ? 'principal' : 'secundario'}
          testID="analisar"
        />
      </View>
    </View>
  )
}

function Compacto({ item, naFila }: { item: Item; naFila: boolean }) {
  const { fontScale } = useWindowDimensions()
  const embaixo = fontScale > FONTE_GRANDE
  const situacao = textoDaSituacao(item.situacao)
  return (
    <View testID={`linha-${item.id}`} style={embaixo ? estilos.empilhado : estilos.linha}>
      <View style={!embaixo && estilos.meio}>
        <Texto variante="subtitulo">{item.resumo}</Texto>
        <View style={estilos.detalhe}>
          <Texto variante="suave">{item.solicitante.nome}</Texto>
          <Texto variante="suave">
            {` · ${naFila ? TEXTOS.haDias(diasDesde(item.aguardando_desde)) : item.tipo_nome}`}
          </Texto>
        </View>
        {!naFila && <Texto variante="suave">{TEXTOS.atualizadaEm(dataCurta(item.atualizada_em))}</Texto>}
      </View>
      <View style={embaixo ? estilos.empilhado : estilos.direita}>
        {item.valor !== null && (
          <Texto variante="numero" numberOfLines={1} adjustsFontSizeToFit>
            {reais(item.valor)}
          </Texto>
        )}
        {!naFila && (
          <Selo
            texto={situacao}
            tom={tomDaSituacao(item.situacao)}
            rotulo={TEXTOS.seloDeSituacao(situacao)}
            aDireita={!embaixo}
          />
        )}
      </View>
    </View>
  )
}

const estilos = StyleSheet.create({
  item: { alignSelf: 'stretch', minHeight: ALVO_MINIMO },
  pressionado: { opacity: 0.85 },
  selos: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  tituloDoCheio: { marginTop: 16 },
  tituloDoNeutro: { marginTop: 14, marginBottom: 2 },
  valorDoNeutro: { fontSize: 22 },
  acaoDoCheio: { marginTop: 16 },
  acaoDoNeutro: { marginTop: 14 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  empilhado: { flexDirection: 'column', alignItems: 'flex-start', gap: 6 },
  meio: { flex: 1 },
  detalhe: { flexDirection: 'row', flexWrap: 'wrap' },
  direita: { flexShrink: 0, maxWidth: '50%', alignItems: 'flex-end', gap: 4 },
})
