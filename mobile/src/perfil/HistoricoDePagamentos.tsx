import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { textoDaSituacaoDaCobranca, textoDaSituacaoDoPagamento } from '@/financeiro/rotulos'
import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

import { useCobrancasDoPerfil, type CobrancaDoPerfil, type PerfilDe } from './consultas'
import { PaginasSeguintes } from './PaginasSeguintes'

function Cobranca({ cobranca }: { cobranca: CobrancaDoPerfil }) {
  return (
    <View style={estilos.cobranca}>
      <Texto variante="forte">{cobranca.descricao}</Texto>
      <Texto>
        {TEXTOS.perfil.linhaDaCobranca(
          textoDaSituacaoDaCobranca(cobranca.situacao),
          reais(cobranca.valor),
          dataDaApi(cobranca.vencimento),
        )}
      </Texto>
      {cobranca.pagamentos.map((pagamento, indice) => (
        <Texto key={indice} variante="suave">
          {TEXTOS.perfil.linhaDoPagamento(
            TEXTOS.perfil.formas[pagamento.forma] ?? pagamento.forma,
            dataDaApi(pagamento.data_pagamento),
            textoDaSituacaoDoPagamento(pagamento.situacao),
          )}
        </Texto>
      ))}
      <Botao
        rotulo={TEXTOS.perfil.abrirCobranca}
        variante="secundario"
        aoTocar={() => router.push({ pathname: '/cobranca/[id]', params: { id: cobranca.id } })}
      />
    </View>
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
    <Secao titulo={TEXTOS.perfil.historico}>
      {itens.length === 0 && <Texto>{TEXTOS.perfil.nenhumaCobranca}</Texto>}
      {itens.map((cobranca) => (
        <Cobranca key={cobranca.id} cobranca={cobranca} />
      ))}
      <PaginasSeguintes
        rotulo={TEXTOS.perfil.carregarMaisCobrancas}
        temMais={temMais}
        erro={erro}
        carregando={carregando}
        aoCarregar={carregarMais}
      />
    </Secao>
  )
}

const estilos = StyleSheet.create({ cobranca: { gap: 4 } })
