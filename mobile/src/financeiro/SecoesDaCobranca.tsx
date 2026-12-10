import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useApi } from '@/api/ProvedorDaApi'
import { abrirAnexo, AnexoNaoAbriu, SemVisualizador } from '@/arquivos/anexos'
import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { dataCurta } from '@/notificacoes/caixa'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

import {
  baixarComprovante,
  type DetalheDaCobranca,
  type PagamentoDaCobranca,
  type RegistroDoHistorico,
} from './consultas'
import { mensagemDoErroDaCobranca } from './erros'
import {
  textoDaAcaoNoHistoricoCobranca,
  textoDaDecisaoDoQuestionamento,
  textoDaFormaDePagamento,
  textoDaSituacaoDoPagamento,
  textoDaSituacaoDoQuestionamento,
} from './rotulos'

function erroDoArquivo(erro: unknown): string {
  if (erro instanceof SemVisualizador) return TEXTOS.semVisualizador
  if (erro instanceof AnexoNaoAbriu) return TEXTOS.naoAbriuArquivo
  return mensagemDoErroDaCobranca(erro)
}

function ordenarHistoricoMaisRecente(registros: RegistroDoHistorico[]): RegistroDoHistorico[] {
  return registros
    .map((registro, indice) => ({ registro, indice }))
    .sort((a, b) => {
      const tempoA = Date.parse(a.registro.criado_em)
      const tempoB = Date.parse(b.registro.criado_em)
      if (!Number.isNaN(tempoA) && !Number.isNaN(tempoB) && tempoA !== tempoB) {
        return tempoB - tempoA
      }
      if (a.registro.criado_em !== b.registro.criado_em) {
        return b.registro.criado_em.localeCompare(a.registro.criado_em)
      }
      return b.indice - a.indice
    })
    .map((item) => item.registro)
}

function ItemPagamento({ cobrancaId, pagamento }: { cobrancaId: string; pagamento: PagamentoDaCobranca }) {
  const api = useApi()
  const conectado = useConectado()
  const [abrindo, definirAbrindo] = useState(false)
  const [erro, definirErro] = useState<string | null>(null)

  const forma = textoDaFormaDePagamento(pagamento.forma)
  const data = dataDaApi(pagamento.data_pagamento)
  const situacao = textoDaSituacaoDoPagamento(pagamento.situacao)
  const recebedor = pagamento.recebedor ? TEXTOS.recebedorDoPagamento(pagamento.recebedor.nome) : ''
  const linha = `${TEXTOS.resumoPagamento(forma, data, situacao)}${recebedor}`

  async function abrir() {
    definirErro(null)
    definirAbrindo(true)
    try {
      const { bytes, tipo } = await baixarComprovante(api, cobrancaId, pagamento.id)
      await abrirAnexo(bytes, tipo)
    } catch (falha) {
      definirErro(erroDoArquivo(falha))
    } finally {
      definirAbrindo(false)
    }
  }

  return (
    <View style={estilos.bloco} testID={`pagamento-${pagamento.id}`}>
      <Texto>{linha}</Texto>
      {pagamento.decidido_por && (
        <Texto variante="suave">{TEXTOS.decididoPorNome(pagamento.decidido_por.nome)}</Texto>
      )}
      {Boolean(pagamento.motivo_texto) && (
        <Texto variante="suave">{TEXTOS.motivoDaDecisao(pagamento.motivo_texto)}</Texto>
      )}
      {Boolean(pagamento.decisao_texto) && <Texto variante="suave">{pagamento.decisao_texto}</Texto>}
      {pagamento.comprovante_disponivel && (
        <Botao
          rotulo={abrindo ? TEXTOS.abrindoArquivo : TEXTOS.abrirComprovante}
          variante="secundario"
          aoTocar={() => void abrir()}
          desabilitado={!conectado || abrindo}
          testID={`comprovante-${pagamento.id}`}
        />
      )}
      {erro && <Texto variante="erro">{erro}</Texto>}
    </View>
  )
}

export function SecoesDaCobranca({
  detalhe,
  historico,
}: {
  detalhe: DetalheDaCobranca
  historico: RegistroDoHistorico[] | undefined
}) {
  return (
    <View style={estilos.secoes}>
      {detalhe.pagamentos.length > 0 && (
        <Secao titulo={TEXTOS.secaoPagamentos}>
          {detalhe.pagamentos.map((pagamento) => (
            <ItemPagamento key={pagamento.id} cobrancaId={detalhe.id} pagamento={pagamento} />
          ))}
        </Secao>
      )}

      {detalhe.questionamentos.length > 0 && (
        <Secao titulo={TEXTOS.secaoQuestionamentos}>
          {detalhe.questionamentos.map((item) => (
            <View key={item.id} style={estilos.bloco}>
              <Texto>{item.texto}</Texto>
              <Texto variante="suave">{textoDaSituacaoDoQuestionamento(item.situacao)}</Texto>
              {item.decisao && <Texto>{textoDaDecisaoDoQuestionamento(item.decisao)}</Texto>}
              {item.decidido_por && (
                <Texto variante="suave">{TEXTOS.decididoPorNome(item.decidido_por.nome)}</Texto>
              )}
              {Boolean(item.motivo_texto) && (
                <Texto variante="suave">{TEXTOS.motivoDaDecisao(item.motivo_texto)}</Texto>
              )}
              {Boolean(item.decisao_texto) && <Texto variante="suave">{item.decisao_texto}</Texto>}
            </View>
          ))}
        </Secao>
      )}

      {detalhe.convocacao && (
        <Secao titulo={TEXTOS.secaoConvocacao}>
          <Texto>{TEXTOS.convocadoEm(dataCurta(detalhe.convocacao.convocado_em))}</Texto>
          {Boolean(detalhe.convocacao.justificativa_do_devedor) && (
            <Texto>{TEXTOS.justificativaTexto(detalhe.convocacao.justificativa_do_devedor)}</Texto>
          )}
          {detalhe.convocacao.decidido_por && (
            <Texto variante="suave">{TEXTOS.decididoPorNome(detalhe.convocacao.decidido_por.nome)}</Texto>
          )}
          {Boolean(detalhe.convocacao.motivo_texto) && (
            <Texto variante="suave">{TEXTOS.motivoDaDecisao(detalhe.convocacao.motivo_texto)}</Texto>
          )}
          {Boolean(detalhe.convocacao.decisao_texto) && (
            <Texto variante="suave">{detalhe.convocacao.decisao_texto}</Texto>
          )}
        </Secao>
      )}

      {detalhe.renegociacao && (
        <Secao titulo={TEXTOS.secaoRenegociacao}>
          <Texto>
            {TEXTOS.valorAcordado(
              reais(detalhe.renegociacao.valor_acordado),
              detalhe.renegociacao.quantidade_parcelas,
            )}
          </Texto>
          <Texto variante="suave">{TEXTOS.decididoPorNome(detalhe.renegociacao.decidido_por.nome)}</Texto>
          {Boolean(detalhe.renegociacao.motivo_texto) && (
            <Texto variante="suave">{TEXTOS.motivoDaDecisao(detalhe.renegociacao.motivo_texto)}</Texto>
          )}
          {Boolean(detalhe.renegociacao.decisao_texto) && (
            <Texto variante="suave">{detalhe.renegociacao.decisao_texto}</Texto>
          )}
        </Secao>
      )}

      {detalhe.isencao && (
        <Secao titulo={TEXTOS.secaoIsencao}>
          <Texto variante="suave">{TEXTOS.decididoPorNome(detalhe.isencao.por.nome)}</Texto>
          <Texto>{detalhe.isencao.justificativa}</Texto>
        </Secao>
      )}

      {detalhe.cancelamento && (
        <Secao titulo={TEXTOS.secaoCancelamento}>
          <Texto variante="suave">{TEXTOS.decididoPorNome(detalhe.cancelamento.por.nome)}</Texto>
          {Boolean(detalhe.cancelamento.motivo_texto) && (
            <Texto variante="suave">{TEXTOS.motivoDaDecisao(detalhe.cancelamento.motivo_texto)}</Texto>
          )}
          {Boolean(detalhe.cancelamento.texto) && <Texto>{detalhe.cancelamento.texto}</Texto>}
        </Secao>
      )}

      {detalhe.perdao && (
        <Secao titulo={TEXTOS.secaoPerdao}>
          <Texto variante="suave">{TEXTOS.decididoPorNome(detalhe.perdao.por.nome)}</Texto>
          {Boolean(detalhe.perdao.motivo_texto) && (
            <Texto variante="suave">{TEXTOS.motivoDaDecisao(detalhe.perdao.motivo_texto)}</Texto>
          )}
          {Boolean(detalhe.perdao.texto) && <Texto>{detalhe.perdao.texto}</Texto>}
        </Secao>
      )}

      {detalhe.estorno && (
        <Secao titulo={TEXTOS.secaoEstorno}>
          <Texto variante="suave">{TEXTOS.decididoPorNome(detalhe.estorno.registrado_por.nome)}</Texto>
          <Texto>{reais(detalhe.estorno.valor)}</Texto>
          {Boolean(detalhe.estorno.motivo_texto) && (
            <Texto variante="suave">{TEXTOS.motivoDaDecisao(detalhe.estorno.motivo_texto)}</Texto>
          )}
          <Texto>{detalhe.estorno.justificativa}</Texto>
        </Secao>
      )}

      {historico && (
        <View testID="historico-da-cobranca">
          <Secao titulo={TEXTOS.historicoTitulo}>
            {ordenarHistoricoMaisRecente(historico).map((registro, indice) => {
              const titulo = `${textoDaAcaoNoHistoricoCobranca(registro.acao)} — ${
                registro.ator?.nome ?? TEXTOS.sistema
              }`
              return (
                <View key={`${registro.acao}-${registro.criado_em}-${indice}`} style={estilos.bloco}>
                  <Texto>{registro.justificativa ? `${titulo}: ${registro.justificativa}` : titulo}</Texto>
                  <Texto variante="suave">{dataCurta(registro.criado_em)}</Texto>
                </View>
              )
            })}
          </Secao>
        </View>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  secoes: { gap: 16 },
  bloco: { gap: 4 },
})
