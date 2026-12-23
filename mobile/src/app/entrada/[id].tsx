import Ionicons from '@expo/vector-icons/Ionicons'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { useApi } from '@/api/ProvedorDaApi'
import { abrirAnexo, AnexoNaoAbriu, SemVisualizador, vezDosAnexos } from '@/arquivos/anexos'
import { nomeLegivelDoAnexo } from '@/arquivos/nomeLegivel'
import { AcoesDaEntrada } from '@/financeiro/AcoesDaEntrada'
import {
  baixarComprovanteDaEntrada,
  useDetalheDaEntrada,
  useHistoricoDaEntrada,
  type ItemDeEntrada,
} from '@/financeiro/consultas'
import { ListaDeHistorico } from '@/financeiro/ListaDeHistorico'
import {
  textoDaAcaoNoHistoricoEntrada,
  textoDaSituacaoDaEntrada,
  tomDaSituacaoDaEntrada,
} from '@/financeiro/rotulos'
import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { dataCurta } from '@/notificacoes/caixa'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { ALVO_MINIMO, Botao, Linha, Secao, Selo, Tela, Texto } from '@/ui'

function voltar() {
  if (router.canGoBack()) router.back()
  else router.navigate('/financeiro')
}

function erroDoArquivo(erro: unknown): string {
  if (erro instanceof SemVisualizador) return TEXTOS.semVisualizador
  if (erro instanceof AnexoNaoAbriu) return TEXTOS.naoAbriuArquivo
  return mensagemDoErro(erro)
}

// O comprovante só é oferecido quando a API diz que está disponível ao usuário; o arquivo é baixado com o
// token para o cache privado e aberto no visualizador do sistema (RF-071, RNF-17, ADR-025).
function Comprovante({ entrada }: { entrada: ItemDeEntrada }) {
  const api = useApi()
  const conectado = useConectado()
  const [abrindo, definirAbrindo] = useState(false)
  const [erro, definirErro] = useState<string | null>(null)

  async function abrir() {
    definirErro(null)
    definirAbrindo(true)
    try {
      // Guardada antes do pedido: se a sessão acabar no meio, o arquivo não é aberto (ADR-025).
      const vez = vezDosAnexos()
      const { bytes, tipo } = await baixarComprovanteDaEntrada(api, entrada.id)
      await abrirAnexo(bytes, tipo, vez)
    } catch (falha) {
      definirErro(erroDoArquivo(falha))
    } finally {
      definirAbrindo(false)
    }
  }

  const visivel = nomeLegivelDoAnexo(entrada.comprovante_nome)
  const rotulo = visivel ? TEXTOS.abrirComprovanteComNome(visivel) : TEXTOS.abrirComprovante
  return (
    <View style={estilos.bloco}>
      <Botao
        rotulo={abrindo ? TEXTOS.abrindoArquivo : rotulo}
        variante="secundario"
        aoTocar={() => void abrir()}
        desabilitado={!conectado || abrindo}
        testID="entrada-abrir-comprovante"
      />
      {erro && <Texto variante="erro">{erro}</Texto>}
    </View>
  )
}

// A devolução leva à saída de origem por um botão próprio; o texto acima continua só texto.
function AbrirASaida({ saidaId }: { saidaId: string }) {
  return (
    <Botao
      rotulo={TEXTOS.abrirASaida}
      variante="secundario"
      aoTocar={() => router.push({ pathname: '/saida/[id]', params: { id: saidaId } })}
      testID="entrada-abrir-saida"
    />
  )
}

function Decisao({ entrada }: { entrada: ItemDeEntrada }) {
  if (!entrada.decidido_por) return null
  const quando = entrada.decidido_em ? ` — ${dataCurta(entrada.decidido_em)}` : ''
  return (
    <View style={estilos.bloco} testID="decisao-da-entrada">
      <Linha rotulo={TEXTOS.decididaPor} valor={`${entrada.decidido_por.nome}${quando}`} />
      {Boolean(entrada.motivo_texto) && (
        <Texto variante="suave">{TEXTOS.motivoDaDecisao(entrada.motivo_texto)}</Texto>
      )}
      {Boolean(entrada.decisao_texto) && <Texto variante="suave">{entrada.decisao_texto}</Texto>}
    </View>
  )
}

function Estorno({ entrada }: { entrada: ItemDeEntrada }) {
  if (!entrada.estorno) return null
  const { estorno } = entrada
  return (
    <View testID="estorno-da-entrada">
      <Secao titulo={TEXTOS.secaoEstorno}>
        <Texto>{reais(estorno.valor)}</Texto>
        {Boolean(estorno.motivo_texto) && (
          <Texto variante="suave">{TEXTOS.motivoDaDecisao(estorno.motivo_texto)}</Texto>
        )}
        <Texto>{estorno.justificativa}</Texto>
        <Texto variante="suave">
          {`${TEXTOS.decididoPorNome(estorno.registrado_por.nome)} — ${dataCurta(estorno.registrado_em)}`}
        </Texto>
      </Secao>
    </View>
  )
}

export default function DetalheDaEntradaTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { tema } = useMarca()
  const detalhe = useDetalheDaEntrada(id)
  const historico = useHistoricoDaEntrada(id)
  const [atualizada, definirAtualizada] = useState(false)
  const dados = detalhe.data
  const devolucao = dados?.tipo === 'DEVOLUCAO'
  const situacao = dados ? textoDaSituacaoDaEntrada(dados.situacao) : ''

  return (
    <Tela>
      <View style={estilos.topo}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={TEXTOS.voltar}
          onPress={voltar}
          style={estilos.voltar}
          testID="entrada-voltar"
        >
          <Ionicons name="arrow-back" size={24} color={tema.texto} />
        </Pressable>
        <Texto variante="titulo" accessibilityRole="header" style={estilos.titulo}>
          {devolucao ? TEXTOS.entradaDevolucaoTitulo : TEXTOS.entradaTitulo}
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
          testID="detalhe-da-entrada"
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
          <View style={estilos.cabecalho}>
            <View style={estilos.linhaSituacao}>
              <Texto variante="suave">{TEXTOS.rotuloSituacao}</Texto>
              <Selo
                texto={situacao}
                tom={tomDaSituacaoDaEntrada(dados.situacao)}
                rotulo={TEXTOS.seloDeSituacao(situacao)}
              />
            </View>
            {devolucao && <Texto variante="forte">{TEXTOS.devolucaoVinculada}</Texto>}
            {devolucao && dados.saida_id && <AbrirASaida saidaId={dados.saida_id} />}
            <Linha rotulo={TEXTOS.rotuloOrigem} valor={dados.origem} />
            <Linha rotulo={TEXTOS.rotuloCategoria} valor={dados.categoria_nome} />
            <Linha rotulo={TEXTOS.rotuloValor} valor={reais(dados.valor)} />
            <Linha rotulo={TEXTOS.campoData} valor={dataDaApi(dados.data)} />
            <Linha rotulo={TEXTOS.rotuloEvidencia} valor={dados.evidencia_texto || '—'} />
            <Linha
              rotulo={TEXTOS.registradaPor}
              valor={`${dados.registrada_por.nome} — ${dataCurta(dados.registrada_em)}`}
            />
            <Decisao entrada={dados} />
          </View>

          {dados.comprovante_disponivel && <Comprovante entrada={dados} />}

          <Estorno entrada={dados} />

          {atualizada && <Texto variante="forte">{TEXTOS.entradaAtualizada}</Texto>}

          <AcoesDaEntrada detalhe={dados} aoConcluir={() => definirAtualizada(true)} />

          {historico.data && (
            <ListaDeHistorico
              registros={historico.data}
              textoDaAcao={textoDaAcaoNoHistoricoEntrada}
              testID="historico-da-entrada"
            />
          )}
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
  bloco: { gap: 4 },
})
