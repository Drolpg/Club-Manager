import { router, useLocalSearchParams } from 'expo-router'
import { useLayoutEffect, useRef, useState, type ComponentRef } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { BarraDeAcoes, FormularioAberto, useAcoesDaSolicitacao } from '@/aprovacoes/AcoesDaSolicitacao'
import { conteudoDoGasto } from '@/aprovacoes/conteudo'
import { useDetalhe, useHistorico, useVisaoDoCaixa, type Detalhe } from '@/aprovacoes/consultas'
import { DestaqueDaSolicitacao } from '@/aprovacoes/DestaqueDaSolicitacao'
import { Historico } from '@/aprovacoes/Historico'
import { Versao } from '@/aprovacoes/Versao'
import { VisaoDoCaixa } from '@/aprovacoes/VisaoDoCaixa'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { ALVO_MINIMO, Esqueleto, FalhaDaLista, ListaVazia, Tela, Texto } from '@/ui'

// O detalhe fica sobre as abas: voltar leva à tela de onde ele foi aberto (a fila, a lista ou a caixa).
function voltar() {
  if (router.canGoBack()) router.back()
  else router.navigate('/aprovacoes')
}

// O detalhe de uma solicitação: versões, decisões, indicação e histórico (RF-043). O ID não é segredo, e a
// API decide se quem pergunta pode ver.
export default function DetalheDaSolicitacao() {
  const { id, de } = useLocalSearchParams<{ id: string; de?: string }>()
  const { tema } = useMarca()
  const conectado = useConectado()
  const detalhe = useDetalhe(id)
  const historico = useHistorico(id)
  // Só o nome do link: quem diz para onde se volta é a navegação.
  const paraAprovacoes = de === 'aprovacoes' || !router.canGoBack()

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
          <Texto variante="forte" style={{ color: tema.textoDestaque }}>
            {TEXTOS.linkDeVolta(paraAprovacoes ? TEXTOS.aprovacoesTitulo : TEXTOS.voltar)}
          </Texto>
        </Pressable>
        {!detalhe.data && (
          <Texto variante="titulo" accessibilityRole="header">
            {TEXTOS.solicitacaoTitulo}
          </Texto>
        )}
      </View>
      {detalhe.data ? (
        <Aberta dados={detalhe.data} detalhe={detalhe} historico={historico} />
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
  const [atualizada, definirAtualizada] = useState(false)
  const acoes = useAcoesDaSolicitacao(dados)
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null)
  // Só a chegada do formulário, ou do aviso de que ele não vale mais, rola a tela: depois, a altura muda
  // enquanto a pessoa digita ou gira o aparelho.
  const falta = useRef(false)
  useLayoutEffect(() => {
    if (acoes.naoValeMais) falta.current = true
  }, [acoes.naoValeMais])

  const barra = (
    <BarraDeAcoes
      acoes={acoes}
      aoAbrir={(acao) => {
        falta.current = acao !== acoes.aberta
        acoes.abrir(acao)
      }}
    />
  )
  return (
    <>
      <ScrollView
        ref={rolagem}
        testID="detalhe-da-solicitacao"
        style={estilos.rolagem}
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
        <DestaqueDaSolicitacao dados={dados} versao={atual} />
        {atualizada && <Texto variante="forte">{TEXTOS.solicitacaoAtualizada}</Texto>}
        {(acoes.aberta || acoes.naoValeMais) && (
          <View
            key={acoes.aberta}
            onLayout={({ nativeEvent }) => {
              if (!falta.current) return
              falta.current = false
              rolagem.current?.scrollTo({ y: nativeEvent.layout.y, animated: true })
            }}
          >
            <FormularioAberto acoes={acoes} aoConcluir={() => definirAtualizada(true)} />
          </View>
        )}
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
        {!acoes.fixa && barra}
      </ScrollView>
      {acoes.fixa && barra}
    </>
  )
}

const estilos = StyleSheet.create({
  topo: { paddingHorizontal: 16, paddingTop: 4 },
  voltar: { minWidth: ALVO_MINIMO, minHeight: ALVO_MINIMO, alignSelf: 'flex-start', justifyContent: 'center' },
  rolagem: { flex: 1 },
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
