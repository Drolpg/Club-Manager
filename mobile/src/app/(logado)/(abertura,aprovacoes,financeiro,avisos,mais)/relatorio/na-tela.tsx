import { useLocalSearchParams } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { EsperaDaConsulta } from '@/administracao/gestao'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { ConteudoNaTela } from '@/relatorios/ConteudoNaTela'
import { consultaDaRota, useRelatorioNaTela } from '@/relatorios/naTela'
import { TEXTOS } from '@/textos'
import { Tela } from '@/ui'

// Um relatório do clube, lido na tela (RF-205). Os parâmetros são entrada externa: só servem para a consulta.
export default function RelatorioNaTela() {
  const consulta = consultaDaRota(useLocalSearchParams())
  const relatorio = useRelatorioNaTela(consulta)
  return (
    <Tela>
      <TopoComVoltar
        titulo={relatorio.data?.titulo ?? TEXTOS.relatorios.relatorio}
        testID="relatorio-na-tela-voltar"
        semHistorico="/relatorios"
      />
      {relatorio.data ? (
        // A chave recomeça as partes quando o relatório é carregado de novo.
        <ConteudoNaTela
          key={relatorio.dataUpdatedAt}
          consulta={consulta}
          relatorio={relatorio.data}
          resposta={relatorio}
        />
      ) : (
        <View style={estilos.conteudo}>
          <EsperaDaConsulta consulta={{ ...relatorio, data: undefined }} />
        </View>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { paddingHorizontal: 16, paddingTop: 4, gap: 14 } })
