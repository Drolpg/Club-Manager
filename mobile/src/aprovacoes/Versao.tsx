import { StyleSheet, View } from 'react-native'

import { reais } from '@/formatos/dinheiro'
import { dataCurta } from '@/notificacoes/caixa'
import { TEXTOS } from '@/textos'
import { Linha, Secao, Texto } from '@/ui'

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

export function Versao({ versao, temValor }: { versao: Dados; temValor: boolean }) {
  const gasto = conteudoDoGasto(versao.conteudo)
  const evento = gasto ? null : conteudoDoEvento(versao.conteudo)
  return (
    <View testID={`versao-${versao.numero}`}>
      <Secao titulo={TEXTOS.versaoDaSolicitacao(versao.numero, versao.resumo)}>
        {temValor && <Linha rotulo={TEXTOS.rotuloValor} valor={reais(versao.valor)} />}
        <Linha rotulo={TEXTOS.rotuloAutor} valor={versao.autor.nome} />
        <Linha rotulo={TEXTOS.rotuloCriadaEm} valor={dataCurta(versao.criada_em)} />
        {versao.justificativa ? (
          <Linha rotulo={TEXTOS.rotuloJustificativa} valor={versao.justificativa} />
        ) : null}
        <Texto variante="suave">{TEXTOS.rotuloConteudo}</Texto>
        {gasto ? (
          <ConteudoDoGasto gasto={gasto} total={versao.valor} />
        ) : evento ? (
          <ConteudoDoEvento evento={evento} numero={versao.numero} />
        ) : (
          <ConteudoGenerico valor={versao.conteudo} />
        )}
        <Decisao versao={versao} />
      </Secao>
    </View>
  )
}

const estilos = StyleSheet.create({ decisao: { gap: 4 } })
