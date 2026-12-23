import Ionicons from '@expo/vector-icons/Ionicons'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { useApi } from '@/api/ProvedorDaApi'
import { abrirAnexo, AnexoNaoAbriu, SemVisualizador, vezDosAnexos } from '@/arquivos/anexos'
import { apagarArquivo, recuperarFotoPendente } from '@/arquivos/comprovantes'
import { AcoesDaCobranca, type FotoPendenteInicial } from '@/financeiro/AcoesDaCobranca'
import { CartaoPix } from '@/financeiro/CartaoPix'
import {
  baixarRecibo,
  useDetalheDaCobranca,
  useHistoricoDaCobranca,
} from '@/financeiro/consultas'
import { mensagemDoErroDaCobranca } from '@/financeiro/erros'
import { textoDaSituacaoDaCobranca, tomDaSituacaoDaCobranca } from '@/financeiro/rotulos'
import { SecoesDaCobranca } from '@/financeiro/SecoesDaCobranca'
import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Botao, Linha, Selo, Tela, Texto } from '@/ui'

function voltar() {
  if (router.canGoBack()) router.back()
  else router.navigate('/financeiro')
}

function erroDoRecibo(erro: unknown): string {
  if (erro instanceof SemVisualizador) return TEXTOS.semVisualizador
  if (erro instanceof AnexoNaoAbriu) return TEXTOS.naoAbriuArquivo
  return mensagemDoErroDaCobranca(erro)
}

export default function DetalheDaCobrancaTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { tema } = useMarca()
  const api = useApi()
  const conectado = useConectado()
  const detalhe = useDetalheDaCobranca(id)
  const historico = useHistoricoDaCobranca(id)
  const dados = detalhe.data
  const situacao = dados ? textoDaSituacaoDaCobranca(dados.situacao) : ''
  const [baixandoRecibo, definirBaixandoRecibo] = useState(false)
  const [erroRecibo, definirErroRecibo] = useState<string | null>(null)
  const [atualizada, definirAtualizada] = useState(false)
  const [fotoPendente, definirFotoPendente] = useState<FotoPendenteInicial | null>(null)
  const conferiuPendente = useRef(false)
  const podeRegistrarPagamento = Boolean(dados?.acoes.includes('registrar_pagamento'))

  useEffect(() => {
    if (!podeRegistrarPagamento || conferiuPendente.current) return
    conferiuPendente.current = true
    let ativo = true
    void recuperarFotoPendente().then((resultado) => {
      if (!ativo) {
        // A tela já saiu: a cópia recuperada não tem mais quem a apague (RNF-17).
        if (resultado.tipo === 'ok') apagarArquivo(resultado.comprovante.uri)
        return
      }
      if (resultado.tipo === 'nenhum') return
      if (resultado.tipo === 'ok') {
        definirFotoPendente({ comprovante: resultado.comprovante, erro: null })
      } else if (resultado.tipo === 'erro_sistema') {
        definirFotoPendente({ comprovante: null, erro: TEXTOS.fotoPerdida })
      } else {
        definirFotoPendente({ comprovante: null, erro: TEXTOS.falhaPrepararFoto })
      }
    })
    return () => {
      ativo = false
    }
  }, [podeRegistrarPagamento])

  async function abrirRecibo() {
    if (!dados) return
    definirErroRecibo(null)
    definirBaixandoRecibo(true)
    try {
      // Guardada antes do pedido: se a sessão acabar no meio, o arquivo não é aberto (ADR-025).
      const vez = vezDosAnexos()
      const { bytes, tipo } = await baixarRecibo(api, dados.id)
      await abrirAnexo(bytes, tipo, vez)
    } catch (erro) {
      definirErroRecibo(erroDoRecibo(erro))
    } finally {
      definirBaixandoRecibo(false)
    }
  }

  return (
    <Tela>
      <View style={estilos.topo}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={TEXTOS.voltar}
          onPress={voltar}
          style={estilos.voltar}
          testID="cobranca-voltar"
        >
          <Ionicons name="arrow-back" size={24} color={tema.texto} />
        </Pressable>
        <Texto variante="titulo" accessibilityRole="header" style={estilos.titulo}>
          {dados?.descricao ?? TEXTOS.cobrancaTitulo}
        </Texto>
      </View>

      {!dados ? (
        <View style={estilos.conteudo}>
          {detalhe.isError ? (
            <Texto variante="erro">{mensagemDoErroDaCobranca(detalhe.error)}</Texto>
          ) : (
            <Texto variante="suave">{TEXTOS.carregando}</Texto>
          )}
        </View>
      ) : (
        <ScrollView
          testID="detalhe-da-cobranca"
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
          <View style={estilos.cabecalho} testID="cabecalho-da-cobranca">
            <View style={estilos.linhaSituacao}>
              <Texto variante="suave">{TEXTOS.rotuloSituacao}</Texto>
              <Selo
                texto={situacao}
                tom={tomDaSituacaoDaCobranca(dados.situacao)}
                rotulo={TEXTOS.seloDeSituacao(situacao)}
                testID="situacao-da-cobranca"
              />
            </View>
            <Texto>{TEXTOS.devedor(dados.devedor.nome)}</Texto>
            <Linha rotulo={TEXTOS.rotuloCategoria} valor={dados.categoria_nome} />
            <Linha rotulo={TEXTOS.rotuloValor} valor={reais(dados.valor)} />
            <Linha rotulo={TEXTOS.rotuloVencimento} valor={dataDaApi(dados.vencimento)} />
          </View>

          {dados.situacao === 'PAGA' && (
            <View style={estilos.blocoRecibo}>
              <Botao
                rotulo={baixandoRecibo ? TEXTOS.abrindoArquivo : TEXTOS.baixarRecibo}
                variante="secundario"
                aoTocar={() => void abrirRecibo()}
                desabilitado={!conectado || baixandoRecibo}
                testID="baixar-recibo"
              />
              {erroRecibo && <Texto variante="erro">{erroRecibo}</Texto>}
            </View>
          )}

          {dados.acoes.includes('registrar_pagamento') && <CartaoPix detalhe={dados} />}

          {atualizada && <Texto variante="forte">{TEXTOS.cobrancaAtualizada}</Texto>}

          <AcoesDaCobranca
            detalhe={dados}
            fotoPendente={fotoPendente}
            aoConcluir={() => {
              definirFotoPendente(null)
              definirAtualizada(true)
            }}
          />

          <SecoesDaCobranca detalhe={dados} historico={historico.data} />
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
  linhaSituacao: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  blocoRecibo: { gap: 8 },
})
