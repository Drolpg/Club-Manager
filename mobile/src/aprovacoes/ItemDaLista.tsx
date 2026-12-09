import { router } from 'expo-router'
import { Pressable, StyleSheet } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { dataCurta } from '@/notificacoes/caixa'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Selo, Texto } from '@/ui'

import type { ItemDaLista as Item } from './consultas'
import { textoDaSituacao, tomDaSituacao } from './rotulos'

// Na fila, quanto tempo espera; em "Todas", a situação e a última mudança.
export function ItemDaLista({ item, emPendencias }: { item: Item; emPendencias: boolean }) {
  const { tema } = useMarca()
  const situacao = textoDaSituacao(item.situacao)
  const quando = emPendencias
    ? TEXTOS.aguardandoDesde(dataCurta(item.aguardando_desde))
    : TEXTOS.atualizadaEm(dataCurta(item.atualizada_em))
  // O rótulo do botão traz tudo, inclusive a situação: no Android, o selo dentro do botão ficaria de fora.
  const rotulo = [
    item.resumo,
    item.tipo_nome,
    item.solicitante.nome,
    ...(item.valor !== null ? [reais(item.valor)] : []),
    ...(emPendencias ? [] : [TEXTOS.seloDeSituacao(situacao)]),
    quando,
  ].join(', ')
  return (
    <Pressable
      testID={`solicitacao-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={() => router.push({ pathname: '/solicitacao/[id]', params: { id: item.id } })}
      style={[estilos.item, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      <Texto variante="forte">{item.resumo}</Texto>
      <Texto variante="suave">{item.tipo_nome}</Texto>
      <Texto>{item.solicitante.nome}</Texto>
      {item.valor !== null && <Texto>{reais(item.valor)}</Texto>}
      {emPendencias ? (
        <Texto variante="suave">{quando}</Texto>
      ) : (
        <>
          <Selo
            texto={situacao}
            tom={tomDaSituacao(item.situacao)}
            rotulo={TEXTOS.seloDeSituacao(situacao)}
          />
          <Texto variante="suave">{quando}</Texto>
        </>
      )}
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  item: { minHeight: ALVO_MINIMO, borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
})
