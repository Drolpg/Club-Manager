import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { ACOES_COM_COMPROVANTE, AcoesDaSaida } from '@/financeiro/AcoesDaSaida'
import { useDetalheDaSaida, useHistoricoDaSaida } from '@/financeiro/consultasDeSaidas'
import { useFotoRecuperada } from '@/financeiro/fotoRecuperada'
import { ListaDeHistorico } from '@/financeiro/ListaDeHistorico'
import { textoDaAcaoNoHistoricoDaSaida } from '@/financeiro/rotulos'
import { RegistrosDaSaida, SecoesDaSaida } from '@/financeiro/SecoesDaSaida'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Tela, Texto } from '@/ui'

// Detalhe da saída sobre as abas (RF-165): tudo vem da API; ações só pelo `acoes` (RNF-16).
export default function DetalheDaSaidaTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const detalhe = useDetalheDaSaida(id)
  const historico = useHistoricoDaSaida(id)
  const [aviso, definirAviso] = useState<string | null>(null)
  const dados = detalhe.data
  const foto = useFotoRecuperada(Boolean(dados?.acoes.some((acao) => ACOES_COM_COMPROVANTE.includes(acao))))

  return (
    <Tela>
      <TopoComVoltar titulo={dados?.descricao ?? ''} testID="saida-voltar" />
      {!dados ? (
        <View style={estilos.conteudo}>
          {detalhe.isError ? (
            <Texto variante="erro">{mensagemDoErro(detalhe.error)}</Texto>
          ) : (
            <Texto variante="suave">{TEXTOS.carregando}</Texto>
          )}
        </View>
      ) : (
        <ScrollView
          testID="detalhe-da-saida"
          contentContainerStyle={estilos.conteudo}
          refreshControl={
            <RefreshControl
              refreshing={detalhe.isRefetching}
              onRefresh={() => {
                void detalhe.refetch()
                void historico.refetch()
              }}
            />
          }
        >
          <SecoesDaSaida saida={dados} />
          {aviso && <Texto variante="forte">{aviso}</Texto>}
          <AcoesDaSaida detalhe={dados} fotoRecuperada={foto} aoConcluir={definirAviso} />
          <RegistrosDaSaida saida={dados} />
          {historico.data && (
            <ListaDeHistorico
              registros={historico.data}
              textoDaAcao={textoDaAcaoNoHistoricoDaSaida}
              testID="historico-da-saida"
            />
          )}
        </ScrollView>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 16 } })
