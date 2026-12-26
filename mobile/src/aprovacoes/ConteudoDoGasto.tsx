import { StyleSheet, View } from 'react-native'

import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Linha, Texto } from '@/ui'

import { AbrirCotacao } from './AbrirCotacao'
import type { ConteudoDoGasto as Gasto } from './conteudo'

// O total é o valor que a API calculou para a versão: o app não soma os itens (RNF-16).
export function ConteudoDoGasto({ gasto, total }: { gasto: Gasto; total: string | null }) {
  return (
    <View style={estilos.gasto}>
      <Linha rotulo={TEXTOS.rotuloDescricao} valor={gasto.descricao} />
      {gasto.cotacao && <AbrirCotacao id={gasto.cotacao.id} nome={gasto.cotacao.nome} />}
      <Linha rotulo={TEXTOS.rotuloCategoria} valor={gasto.categoria} />
      <Linha rotulo={TEXTOS.rotuloSetor} valor={gasto.setor} />
      <Texto variante="suave">{TEXTOS.rotuloItens}</Texto>
      {gasto.itens.map((item, posicao) => (
        // Os itens vêm da versão gravada, que nunca muda: a posição identifica cada um.
        // oxlint-disable-next-line react/no-array-index-key
        <View key={posicao} style={estilos.item}>
          <Texto style={estilos.descricao}>{item.descricao}</Texto>
          <Texto>{reais(item.valor)}</Texto>
        </View>
      ))}
      <View style={estilos.item} testID="total-do-gasto">
        <Texto variante="forte" style={estilos.descricao}>
          {TEXTOS.rotuloTotal}
        </Texto>
        <Texto variante="forte">{reais(total)}</Texto>
      </View>
    </View>
  )
}

const estilos = StyleSheet.create({
  gasto: { gap: 12 },
  item: { flexDirection: 'row', gap: 8 },
  descricao: { flex: 1 },
})
