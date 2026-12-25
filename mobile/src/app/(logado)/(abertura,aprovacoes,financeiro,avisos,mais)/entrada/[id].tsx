import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { Comprovante } from '@/arquivos/Comprovante'
import { useAcoesDaEntrada } from '@/financeiro/AcoesDaEntrada'
import {
  baixarComprovanteDaEntrada,
  useDetalheDaEntrada,
  useHistoricoDaEntrada,
  type ItemDeEntrada,
} from '@/financeiro/consultas'
import { HistoricoDoDetalhe } from '@/financeiro/ListaDeHistorico'
import {
  textoDaAcaoNoHistoricoEntrada,
  textoDaSituacaoDaEntrada,
  tomDaSituacaoDaEntrada,
} from '@/financeiro/rotulos'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { dataCurta } from '@/notificacoes/caixa'
import { mensagemDoErro, TEXTOS } from '@/textos'
import {
  Botao,
  Cartao,
  DestaqueDoDetalhe,
  DetalheComAcoes,
  FalhaDaLista,
  Linha,
  ListaCarregando,
  Secao,
  Tela,
  Texto,
} from '@/ui'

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
  const detalhe = useDetalheDaEntrada(id)
  const historico = useHistoricoDaEntrada(id)
  return (
    <Tela>
      <TopoComVoltar titulo={detalhe.data ? undefined : TEXTOS.entradaTitulo} testID="entrada-voltar" />
      {detalhe.data ? (
        <Aberta dados={detalhe.data} detalhe={detalhe} historico={historico} />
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
  dados: ItemDeEntrada
  detalhe: ReturnType<typeof useDetalheDaEntrada>
  historico: ReturnType<typeof useHistoricoDaEntrada>
}

function Aberta({ dados, detalhe, historico }: PropsDaAberta) {
  const [atualizada, definirAtualizada] = useState(false)
  const acoes = useAcoesDaEntrada(dados, {
    aoAbrir: () => definirAtualizada(false),
    aoConcluir: () => definirAtualizada(true),
  })
  const devolucao = dados.tipo === 'DEVOLUCAO'
  return (
    <DetalheComAcoes
      testID="detalhe-da-entrada"
      atualizando={detalhe.isRefetching}
      aoAtualizar={() => {
        void detalhe.refetch()
        void historico.refetch()
      }}
      falha={detalhe.isError ? mensagemDoErro(detalhe.error) : null}
      destaque={
        <DestaqueDoDetalhe
          testID="cabecalho-da-entrada"
          selos={[
            {
              texto: textoDaSituacaoDaEntrada(dados.situacao),
              tom: tomDaSituacaoDaEntrada(dados.situacao),
            },
          ]}
          titulo={devolucao ? TEXTOS.entradaDevolucaoTitulo : TEXTOS.entradaTitulo}
          valor={reais(dados.valor)}
        />
      }
      aviso={atualizada ? TEXTOS.entradaAtualizada : null}
      {...acoes}
      testIDDaBarra="acoes-da-entrada"
    >
      <Cartao>
        {devolucao && <Texto variante="forte">{TEXTOS.devolucaoVinculada}</Texto>}
        {devolucao && dados.saida_id && <AbrirASaida saidaId={dados.saida_id} />}
        <Linha rotulo={TEXTOS.rotuloOrigem} valor={dados.origem} />
        <Linha rotulo={TEXTOS.rotuloCategoria} valor={dados.categoria_nome} />
        <Linha rotulo={TEXTOS.campoData} valor={dataDaApi(dados.data)} />
        <Linha rotulo={TEXTOS.rotuloEvidencia} valor={dados.evidencia_texto || '—'} />
        {dados.comprovante_disponivel && (
          <Comprovante
            nome={dados.comprovante_nome}
            rotulo={(nome) => (nome ? TEXTOS.abrirComprovanteComNome(nome) : TEXTOS.abrirComprovante)}
            baixar={(api) => baixarComprovanteDaEntrada(api, dados.id)}
            testID="entrada-abrir-comprovante"
          />
        )}
        <Linha
          rotulo={TEXTOS.registradaPor}
          valor={`${dados.registrada_por.nome} — ${dataCurta(dados.registrada_em)}`}
        />
        <Decisao entrada={dados} />
      </Cartao>
      <Estorno entrada={dados} />
      <HistoricoDoDetalhe
        consulta={historico}
        textoDaAcao={textoDaAcaoNoHistoricoEntrada}
        testID="historico-da-entrada"
      />
    </DetalheComAcoes>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4 },
  bloco: { gap: 4 },
})
