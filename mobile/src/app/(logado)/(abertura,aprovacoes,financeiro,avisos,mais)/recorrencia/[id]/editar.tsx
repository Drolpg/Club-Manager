import { useLocalSearchParams } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { SEM_FILTROS_POR_SITUACAO_E_PESSOA, useRecorrencias } from '@/financeiro/consultas'
import { FormularioDeRecorrencia } from '@/financeiro/FormularioDeRecorrencia'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Cartao, FalhaDaLista, ListaCarregando, Tela, Texto } from '@/ui'

// A API não tem a rota de uma recorrência só: a edição a acha na lista completa, ativas e inativas.
export default function EditarRecorrenciaTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const lista = useRecorrencias({ ...SEM_FILTROS_POR_SITUACAO_E_PESSOA, todas: true })
  const recorrencia = lista.data?.find((item) => item.id === id)

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.editarRecorrencia} testID="editar-recorrencia-voltar" />
      {recorrencia ? (
        <FormularioDeRecorrencia key={recorrencia.id} recorrencia={recorrencia} />
      ) : (
        <View style={estilos.conteudo}>
          {lista.isError ? (
            <FalhaDaLista
              mensagem={mensagemDoErro(lista.error)}
              aoTentar={() => void lista.refetch()}
            />
          ) : lista.data ? (
            <Cartao>
              <Texto variante="erro">{TEXTOS.naoEncontrado}</Texto>
            </Cartao>
          ) : (
            <ListaCarregando />
          )}
        </View>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
