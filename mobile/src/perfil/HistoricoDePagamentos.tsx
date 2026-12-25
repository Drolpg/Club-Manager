import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { textoDaSituacaoDaCobranca, textoDaSituacaoDoPagamento } from '@/financeiro/rotulos'
import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Botao, LinhaDeItem, Secao, Texto } from '@/ui'

import { useCobrancasDoPerfil, type CobrancaDoPerfil, type PerfilDe } from './consultas'
import { PaginasSeguintes } from './PaginasSeguintes'

function Cobranca({ cobranca }: { cobranca: CobrancaDoPerfil }) {
  return (
    <LinhaDeItem
      icone="receipt-outline"
      titulo={cobranca.descricao}
      detalhe={[
        TEXTOS.perfil.linhaDaCobranca(
          textoDaSituacaoDaCobranca(cobranca.situacao),
          reais(cobranca.valor),
          dataDaApi(cobranca.vencimento),
        ),
        ...cobranca.pagamentos.map((pagamento) =>
          TEXTOS.perfil.linhaDoPagamento(
            TEXTOS.perfil.formas[pagamento.forma] ?? pagamento.forma,
            dataDaApi(pagamento.data_pagamento),
            textoDaSituacaoDoPagamento(pagamento.situacao),
          ),
        ),
      ]}
    >
      <View style={estilos.abrir}>
        <Botao
          rotulo={TEXTOS.perfil.abrirCobranca}
          doItem={`${cobranca.descricao}, ${dataDaApi(cobranca.vencimento)}`}
          variante="link"
          aoTocar={() => router.push({ pathname: '/cobranca/[id]', params: { id: cobranca.id } })}
        />
      </View>
    </LinhaDeItem>
  )
}

export function HistoricoDePagamentos({
  de,
  primeira,
}: {
  de: PerfilDe
  primeira: { itens: CobrancaDoPerfil[]; tem_mais: boolean }
}) {
  const { itens, temMais, erro, carregando, carregarMais } = useCobrancasDoPerfil(de, primeira)
  return (
    <Secao titulo={TEXTOS.perfil.historico} tipo="linhas" testID="perfil-cobrancas">
      {itens.length === 0 && <Texto style={estilos.vazio}>{TEXTOS.perfil.nenhumaCobranca}</Texto>}
      {itens.map((cobranca) => (
        <Cobranca key={cobranca.id} cobranca={cobranca} />
      ))}
      {temMais && (
        <PaginasSeguintes
          rotulo={TEXTOS.perfil.carregarMaisCobrancas}
          erro={erro}
          carregando={carregando}
          aoCarregar={carregarMais}
        />
      )}
    </Secao>
  )
}

const estilos = StyleSheet.create({ abrir: { alignItems: 'flex-start' }, vazio: { paddingVertical: 12 } })
