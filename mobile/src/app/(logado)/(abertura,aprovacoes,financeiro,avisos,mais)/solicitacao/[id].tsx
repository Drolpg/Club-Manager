import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { DECISOES, FormularioAberto, useAcoesDaSolicitacao } from '@/aprovacoes/AcoesDaSolicitacao'
import { conteudoDoGasto } from '@/aprovacoes/conteudo'
import { useDetalhe, useHistorico, useVisaoDoCaixa, type Detalhe } from '@/aprovacoes/consultas'
import { DestaqueDaSolicitacao } from '@/aprovacoes/DestaqueDaSolicitacao'
import { Historico } from '@/aprovacoes/Historico'
import { ProximaPendencia } from '@/aprovacoes/ProximaPendencia'
import { Versao } from '@/aprovacoes/Versao'
import { VisaoDoCaixa } from '@/aprovacoes/VisaoDoCaixa'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { DetalheComAcoes, Esqueleto, FalhaDaLista, ListaVazia, Tela, Texto } from '@/ui'

// O detalhe de uma solicitação: versões, decisões, indicação e histórico (RF-043). O ID não é segredo, e a
// API decide se quem pergunta pode ver.
export default function DetalheDaSolicitacao() {
  const { id, de } = useLocalSearchParams<{ id: string; de?: string }>()
  const conectado = useConectado()
  const detalhe = useDetalhe(id)
  const historico = useHistorico(id)
  // Só o nome do link: quem diz para onde se volta é a navegação.
  const paraAprovacoes = de === 'aprovacoes' || !router.canGoBack()

  return (
    <Tela>
      <TopoComVoltar
        titulo={detalhe.data ? undefined : TEXTOS.solicitacaoTitulo}
        destino={paraAprovacoes ? TEXTOS.aprovacoesTitulo : undefined}
        semHistorico="/aprovacoes"
        testID="solicitacao-voltar"
      />
      {detalhe.data ? (
        <Aberta key={detalhe.data.id} dados={detalhe.data} detalhe={detalhe} historico={historico} />
      ) : (
        <View style={estilos.conteudo}>
          {detalhe.isError ? (
            <FalhaDaLista
              mensagem={mensagemDoErro(detalhe.error)}
              aoTentar={() => void detalhe.refetch()}
            />
          ) : conectado ? (
            <Esqueleto />
          ) : (
            <ListaVazia texto={TEXTOS.solicitacaoSemRede} />
          )}
        </View>
      )}
    </Tela>
  )
}

interface PropsDaAberta {
  dados: Detalhe
  detalhe: ReturnType<typeof useDetalhe>
  historico: ReturnType<typeof useHistorico>
}

function Aberta({ dados, detalhe, historico }: PropsDaAberta) {
  const atual = dados.versoes.find((versao) => versao.numero === dados.numero_da_versao_atual)
  const anteriores = dados.versoes.filter((versao) => versao !== atual).reverse()
  const gastoEmAnalise = dados.situacao === 'EM_ANALISE' && conteudoDoGasto(atual?.conteudo) !== null
  const caixa = useVisaoDoCaixa(gastoEmAnalise)
  const [concluida, definirConcluida] = useState<string | null>(null)
  const acoes = useAcoesDaSolicitacao(dados)

  return (
    <DetalheComAcoes
      testID="detalhe-da-solicitacao"
      atualizando={detalhe.isRefetching}
      aoAtualizar={() => {
        void detalhe.refetch()
        void historico.refetch()
      }}
      destaque={
        <>
          <DestaqueDaSolicitacao dados={dados} versao={atual} />
          {concluida && <Texto variante="forte">{TEXTOS.solicitacaoAtualizada}</Texto>}
          {concluida && DECISOES.includes(concluida) && <ProximaPendencia decidida={dados.id} />}
        </>
      }
      formulario={<FormularioAberto acoes={acoes} aoConcluir={definirConcluida} />}
      chaveDoFormulario={acoes.naoValeMais ? 'nao-vale-mais' : acoes.aberta}
      soAviso={acoes.naoValeMais}
      linhas={acoes.linhas}
      testIDDaBarra="acoes-da-solicitacao"
      notaDaBarra={acoes.noSite && <Texto variante="suave">{TEXTOS.reenviarOuEditarNoSite}</Texto>}
    >
      {gastoEmAnalise && caixa.data ? <VisaoDoCaixa visao={caixa.data} /> : null}
      {atual && <Versao versao={atual} temValor={dados.tem_valor} atual />}
      <Historico
        registros={historico.data}
        erro={historico.error}
        aoTentar={() => void historico.refetch()}
      />
      {anteriores.length > 0 && (
        <>
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.versoesAnteriores}
          </Texto>
          {anteriores.map((versao) => (
            <Versao key={versao.numero} versao={versao} temValor={dados.tem_valor} />
          ))}
        </>
      )}
    </DetalheComAcoes>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
