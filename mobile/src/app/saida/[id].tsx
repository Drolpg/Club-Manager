import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { ACOES_COM_COMPROVANTE, useAcoesDaSaida } from '@/financeiro/AcoesDaSaida'
import {
  useDetalheDaSaida,
  useHistoricoDaSaida,
  type DetalheDaSaida,
} from '@/financeiro/consultasDeSaidas'
import { useFotoRecuperada, type FotoRecuperada } from '@/financeiro/fotoRecuperada'
import { ListaDeHistorico } from '@/financeiro/ListaDeHistorico'
import { textoDaAcaoNoHistoricoDaSaida } from '@/financeiro/rotulos'
import { DestaqueDaSaida, RegistrosDaSaida, SecoesDaSaida } from '@/financeiro/SecoesDaSaida'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { mensagemDoErro } from '@/textos'
import { DetalheComAcoes, FalhaDaLista, ListaCarregando, Tela, Texto } from '@/ui'

// Detalhe da saída sobre as abas (RF-165): tudo vem da API; ações só pelo `acoes` (RNF-16).
export default function DetalheDaSaidaTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const detalhe = useDetalheDaSaida(id)
  const historico = useHistoricoDaSaida(id)
  const dados = detalhe.data
  const foto = useFotoRecuperada(Boolean(dados?.acoes.some((acao) => ACOES_COM_COMPROVANTE.includes(acao))))
  return (
    <Tela>
      <TopoComVoltar testID="saida-voltar" />
      {dados ? (
        <Aberta dados={dados} detalhe={detalhe} historico={historico} foto={foto} />
      ) : (
        <View style={estilos.conteudo}>
          {detalhe.isError ? (
            <FalhaDaLista
              mensagem={mensagemDoErro(detalhe.error)}
              aoTentar={() => void detalhe.refetch()}
            />
          ) : (
            <ListaCarregando />
          )}
        </View>
      )}
    </Tela>
  )
}

interface PropsDaAberta {
  dados: DetalheDaSaida
  detalhe: ReturnType<typeof useDetalheDaSaida>
  historico: ReturnType<typeof useHistoricoDaSaida>
  foto: FotoRecuperada | null
}

function Aberta({ dados, detalhe, historico, foto }: PropsDaAberta) {
  const [aviso, definirAviso] = useState<string | null>(null)
  const acoes = useAcoesDaSaida({ detalhe: dados, fotoRecuperada: foto, aoConcluir: definirAviso })
  return (
    <DetalheComAcoes
      testID="detalhe-da-saida"
      atualizando={detalhe.isRefetching}
      aoAtualizar={() => {
        void detalhe.refetch()
        void historico.refetch()
      }}
      destaque={
        <>
          <DestaqueDaSaida saida={dados} />
          {aviso && <Texto variante="forte">{aviso}</Texto>}
        </>
      }
      {...acoes}
      testIDDaBarra="acoes-da-saida"
    >
      <SecoesDaSaida saida={dados} />
      <RegistrosDaSaida saida={dados} />
      {historico.data && (
        <ListaDeHistorico
          registros={historico.data}
          textoDaAcao={textoDaAcaoNoHistoricoDaSaida}
          testID="historico-da-saida"
        />
      )}
    </DetalheComAcoes>
  )
}

const estilos = StyleSheet.create({ conteudo: { paddingHorizontal: 16, paddingTop: 4 } })
