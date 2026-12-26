import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Botao, LinhaDeItem, Secao, Texto } from '@/ui'

import type { CobrancasDoPainel } from './consultas'

export function MinhasCobrancas({ cobrancas }: { cobrancas: CobrancasDoPainel }) {
  const { em_aberto: emAberto, atrasadas, em_validacao: emValidacao, proxima } = cobrancas
  return (
    <Secao titulo={TEXTOS.painel.minhasCobrancas} tipo="linhas">
      <Texto style={estilos.resumo}>
        {TEXTOS.painel.resumoDasCobrancas(
          emAberto.quantidade,
          reais(emAberto.total),
          atrasadas.quantidade,
          reais(atrasadas.total),
          emValidacao.quantidade,
        )}
      </Texto>
      {proxima && (
        <LinhaDeItem
          icone="wallet-outline"
          titulo={TEXTOS.painel.proximaCobranca(
            proxima.descricao,
            reais(proxima.valor),
            dataDaApi(proxima.vencimento),
          )}
          aoTocar={() => router.push({ pathname: '/cobranca/[id]', params: { id: proxima.id } })}
        />
      )}
      <Botao
        rotulo={TEXTOS.painel.verMinhasCobrancas}
        variante="link"
        aoTocar={() => router.dismissTo({ pathname: '/financeiro', params: { opcao: 'minhas' } })}
      />
    </Secao>
  )
}

const estilos = StyleSheet.create({ resumo: { paddingVertical: 12 } })
