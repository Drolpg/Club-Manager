import { router } from 'expo-router'
import { Pressable, StyleSheet } from 'react-native'

import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Selo, Texto } from '@/ui'

import type { ItemDeLancamento } from './consultasDeSaidas'
import { destinoDoLancamento } from './destinoDoRegistro'
import { textoDoEstadoDoLancamento, textoDoTipoDoLancamento, tomDoEstadoDoLancamento } from './rotulos'

// O valor vem com o sinal da API ("-R$ 100,00" no estorno); o app não soma nem troca o sinal (RNF-16).
export function ItemDoLancamento({ item }: { item: ItemDeLancamento }) {
  const { tema } = useMarca()
  const destino = destinoDoLancamento(item)
  const tipo = textoDoTipoDoLancamento(item.tipo, item.subtipo)
  const estado = textoDoEstadoDoLancamento(item.estado)
  const valor = reais(item.valor)
  const realizado = item.valor_realizado ? TEXTOS.realizadoValor(reais(item.valor_realizado)) : null
  const realizadoEm = item.realizado_em ? TEXTOS.realizadoEm(dataDaApi(item.realizado_em)) : null
  // O rótulo do botão reúne os dados do item para o leitor de tela (RNF-21).
  const rotulo = [
    dataDaApi(item.data_referencia),
    tipo,
    item.descricao,
    item.categoria.nome,
    item.contraparte,
    valor,
    ...(realizado ? [realizado] : []),
    TEXTOS.seloDeSituacao(estado),
    ...(realizadoEm ? [realizadoEm] : []),
  ].join(', ')

  return (
    <Pressable
      testID={`lancamento-${item.tipo}-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      disabled={!destino}
      onPress={() => {
        if (destino) router.push(destino)
      }}
      style={[estilos.item, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      <Texto variante="suave">{dataDaApi(item.data_referencia)}</Texto>
      <Texto variante="forte">{tipo}</Texto>
      <Texto>{item.descricao}</Texto>
      <Texto variante="suave">{item.categoria.nome}</Texto>
      <Texto variante="suave">{item.contraparte}</Texto>
      <Texto variante="forte">{valor}</Texto>
      {realizado && <Texto>{realizado}</Texto>}
      <Selo
        texto={estado}
        tom={tomDoEstadoDoLancamento(item.estado)}
        rotulo={TEXTOS.seloDeSituacao(estado)}
      />
      {realizadoEm && <Texto variante="suave">{realizadoEm}</Texto>}
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  item: {
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    gap: 4,
  },
})
