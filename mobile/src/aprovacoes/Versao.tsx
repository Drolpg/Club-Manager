import { StyleSheet, View } from 'react-native'

import { reais } from '@/formatos/dinheiro'
import { dataCurta } from '@/notificacoes/caixa'
import { TEXTOS } from '@/textos'
import { Cartao, Linha, Texto } from '@/ui'

import type { Versao as Dados } from './consultas'
import { ConteudoGenerico } from './ConteudoGenerico'
import { conteudoDoEvento, conteudoDoGasto } from './conteudo'
import { ConteudoDoEvento } from './ConteudoDoEvento'
import { ConteudoDoGasto } from './ConteudoDoGasto'
import { textoDaDecisao } from './rotulos'

function Decisao({ versao }: { versao: Dados }) {
  const decisao = versao.decisao
  if (!decisao) return <Texto variante="suave">{TEXTOS.semDecisao}</Texto>
  const quem = TEXTOS.decisaoPor(
    textoDaDecisao(decisao.tipo),
    decisao.aprovador.nome,
    dataCurta(decisao.criada_em),
  )
  return (
    <View style={estilos.decisao}>
      <Texto variante="forte">{decisao.aprovacao_propria ? `${quem}${TEXTOS.aprovacaoPropria}` : quem}</Texto>
      <Texto>{TEXTOS.motivoDaDecisao(decisao.motivo_texto)}</Texto>
      {decisao.texto ? <Texto>{decisao.texto}</Texto> : null}
      {decisao.mensagem ? <Texto>{TEXTOS.mensagemDaDecisao(decisao.mensagem)}</Texto> : null}
      {decisao.teto_sugerido !== null && <Texto>{TEXTOS.tetoSugerido(reais(decisao.teto_sugerido))}</Texto>}
    </View>
  )
}

interface Props {
  versao: Dados
  temValor: boolean
  /** A que se decide: o resumo e o valor dela já estão no destaque. */
  atual?: boolean
}

export function Versao({ versao, temValor, atual = false }: Props) {
  const gasto = conteudoDoGasto(versao.conteudo)
  const evento = gasto ? null : conteudoDoEvento(versao.conteudo)
  return (
    <Cartao testID={`versao-${versao.numero}`}>
      {!atual && (
        <Texto variante="subtitulo" accessibilityRole="header">
          {TEXTOS.versaoDaSolicitacao(versao.numero, versao.resumo)}
        </Texto>
      )}
      {temValor && !atual && <Linha rotulo={TEXTOS.rotuloValor} valor={reais(versao.valor)} />}
      {versao.justificativa ? (
        <Linha rotulo={TEXTOS.rotuloJustificativa} valor={versao.justificativa} />
      ) : null}
      {gasto ? (
        <ConteudoDoGasto gasto={gasto} total={versao.valor} />
      ) : evento ? (
        <ConteudoDoEvento evento={evento} numero={versao.numero} />
      ) : (
        <>
          <Texto variante="suave">{TEXTOS.rotuloConteudo}</Texto>
          <ConteudoGenerico valor={versao.conteudo} />
        </>
      )}
      <Texto variante="suave">
        {TEXTOS.versaoDeQuem(versao.numero, versao.autor.nome, dataCurta(versao.criada_em))}
      </Texto>
      <Decisao versao={versao} />
    </Cartao>
  )
}

const estilos = StyleSheet.create({ decisao: { gap: 4 } })
