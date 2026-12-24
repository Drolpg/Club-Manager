import Ionicons from '@expo/vector-icons/Ionicons'
import { router, useLocalSearchParams } from 'expo-router'
import { useRef, useState, type ComponentRef } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { AcoesDaSolicitacao } from '@/aprovacoes/AcoesDaSolicitacao'
import { conteudoDoGasto } from '@/aprovacoes/conteudo'
import { useDetalhe, useHistorico, useVisaoDoCaixa } from '@/aprovacoes/consultas'
import { Historico } from '@/aprovacoes/Historico'
import { textoDaSituacao, tomDaSituacao } from '@/aprovacoes/rotulos'
import { Versao } from '@/aprovacoes/Versao'
import { VisaoDoCaixa } from '@/aprovacoes/VisaoDoCaixa'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { ALVO_MINIMO, Selo, Tela, Texto } from '@/ui'

// O detalhe fica sobre as abas: voltar leva à tela de onde ele foi aberto (a fila, a lista ou a caixa).
function voltar() {
  if (router.canGoBack()) router.back()
  else router.navigate('/aprovacoes')
}

// O detalhe de uma solicitação: versões, decisões, indicação e histórico (RF-043). O ID não é segredo, e a
// API decide se quem pergunta pode ver.
export default function DetalheDaSolicitacao() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { tema } = useMarca()
  const detalhe = useDetalhe(id)
  const historico = useHistorico(id)
  const dados = detalhe.data
  const atual = dados?.versoes.find((versao) => versao.numero === dados.numero_da_versao_atual)
  const gastoEmAnalise = dados?.situacao === 'EM_ANALISE' && conteudoDoGasto(atual?.conteudo) !== null
  const caixa = useVisaoDoCaixa(gastoEmAnalise)
  const situacao = dados ? textoDaSituacao(dados.situacao) : ''
  const [atualizada, definirAtualizada] = useState(false)
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null)

  return (
    <Tela>
      <View style={estilos.topo}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={TEXTOS.voltar}
          onPress={voltar}
          style={estilos.voltar}
          testID="solicitacao-voltar"
        >
          <Ionicons name="arrow-back" size={24} color={tema.texto} />
        </Pressable>
        <Texto variante="titulo" accessibilityRole="header" style={estilos.titulo}>
          {atual?.resumo ?? TEXTOS.solicitacaoTitulo}
        </Texto>
      </View>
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
          ref={rolagem}
          testID="detalhe-da-solicitacao"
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
          <View style={estilos.cabecalho} testID="cabecalho-da-solicitacao">
            <Texto>{dados.tipo_nome}</Texto>
            <View style={estilos.linha}>
              <Texto variante="suave">{TEXTOS.rotuloSituacao}</Texto>
              <Selo
                texto={situacao}
                tom={tomDaSituacao(dados.situacao)}
                rotulo={TEXTOS.seloDeSituacao(situacao)}
                testID="situacao-da-solicitacao"
              />
            </View>
            <Texto>{TEXTOS.solicitante(dados.solicitante.nome)}</Texto>
            {dados.aprovador_indicado && (
              <Texto>{TEXTOS.aprovadorIndicado(dados.aprovador_indicado.nome)}</Texto>
            )}
          </View>
          {gastoEmAnalise && caixa.data ? <VisaoDoCaixa visao={caixa.data} /> : null}
          {atualizada && <Texto variante="forte">{TEXTOS.solicitacaoAtualizada}</Texto>}
          <AcoesDaSolicitacao
            detalhe={dados}
            aoConcluir={() => definirAtualizada(true)}
            aoAvisar={(altura) => rolagem.current?.scrollTo({ y: altura, animated: true })}
          />
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.versoesTitulo}
          </Texto>
          {[...dados.versoes].reverse().map((versao) => (
            <Versao key={versao.numero} versao={versao} temValor={dados.tem_valor} />
          ))}
          {historico.data && <Historico registros={historico.data} />}
        </ScrollView>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 16 },
  voltar: { minWidth: ALVO_MINIMO, minHeight: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1 },
  conteudo: { padding: 24, gap: 16 },
  cabecalho: { gap: 6 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
})
