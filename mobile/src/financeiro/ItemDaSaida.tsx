import { router } from 'expo-router'
import { Pressable, StyleSheet } from 'react-native'

import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Selo, Texto } from '@/ui'

import type { ItemDeSaida } from './consultasDeSaidas'
import { textoDaSituacaoDaSaida, tomDaSituacaoDaSaida } from './rotulos'

// Os valores e o atraso vêm prontos da API; o app não soma nem compara (RNF-16).
export function ItemDaSaida({ item }: { item: ItemDeSaida }) {
  const { tema } = useMarca()
  const situacao = textoDaSituacaoDaSaida(item.situacao)
  const categoria = TEXTOS.categoriaESetor(item.categoria_nome, item.setor_nome)
  const aprovado = TEXTOS.aprovadoValor(reais(item.valor_aprovado_total))
  const enviado = TEXTOS.enviadoValor(reais(item.total_enviado))
  // O rótulo do botão reúne os dados do item para o leitor de tela (RNF-21).
  const rotulo = [
    item.descricao,
    TEXTOS.seloDeSituacao(situacao),
    ...(item.em_atraso ? [TEXTOS.emAtraso] : []),
    item.solicitante.nome,
    categoria,
    aprovado,
    enviado,
  ].join(', ')

  return (
    <Pressable
      testID={`saida-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={() => router.push({ pathname: '/saida/[id]', params: { id: item.id } })}
      style={[estilos.item, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      <Texto variante="forte">{item.descricao}</Texto>
      <Selo
        texto={situacao}
        tom={tomDaSituacaoDaSaida(item.situacao)}
        rotulo={TEXTOS.seloDeSituacao(situacao)}
      />
      {item.em_atraso && <Selo texto={TEXTOS.emAtraso} tom="erro" rotulo={TEXTOS.emAtraso} />}
      <Texto variante="suave">{item.solicitante.nome}</Texto>
      <Texto variante="suave">{categoria}</Texto>
      <Texto>{aprovado}</Texto>
      <Texto>{enviado}</Texto>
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
