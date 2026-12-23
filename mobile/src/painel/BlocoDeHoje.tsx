import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { useVeSolicitacoes } from '@/aprovacoes/acoesGerais'
import { useVeCobrancas, useVeSaidas } from '@/financeiro/acoesGerais'
import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { LinhaDeItem, Secao, Texto } from '@/ui'

import type { DadosDoPainelCompleto } from './consultas'

export function BlocoDeHoje({ hoje }: { hoje: DadosDoPainelCompleto['hoje'] }) {
  const veSolicitacoes = useVeSolicitacoes()
  const veSaidas = useVeSaidas()
  const veCobrancas = useVeCobrancas()
  const validacao = hoje.pendencias_de_validacao
  const aprovacao = hoje.pendencias_de_aprovacao
  const prestacoes = hoje.prestacoes_pendentes
  const inadimplencia = hoje.inadimplencia
  const aguardando = TEXTOS.painel.aguardandoPrestacao(prestacoes.aguardando)
  const demais = TEXTOS.painel.atrasoEConferencia(prestacoes.em_atraso, prestacoes.em_conferencia)
  const resumoDasPrestacoes = `${aguardando}, ${demais}`
  const resumoDaInadimplencia = TEXTOS.painel.inadimplentes(
    inadimplencia.cobrancas,
    inadimplencia.devedores,
    reais(inadimplencia.total),
  )

  return (
    <Secao titulo={TEXTOS.painel.hoje(dataDaApi(hoje.data))}>
      <LinhaDeItem
        icone="hourglass-outline"
        titulo={TEXTOS.painel.emValidacao}
        detalhe={TEXTOS.painel.pagamentosEEntradas(
          validacao.pagamentos.quantidade,
          reais(validacao.pagamentos.total),
          validacao.entradas.quantidade,
          reais(validacao.entradas.total),
        )}
      />
      <View style={estilos.grupo}>
        <Texto variante="suave">{TEXTOS.painel.aprovacoes}</Texto>
        <LinhaDeItem
          icone="checkbox-outline"
          titulo={TEXTOS.painel.naSuaFila(aprovacao.minha_fila)}
          aoTocar={
            veSolicitacoes
              ? () => router.push({ pathname: '/aprovacoes', params: { opcao: 'pendencias' } })
              : undefined
          }
        />
        {aprovacao.por_tipo.map((tipo) => (
          <Texto key={tipo.tipo} variante="suave">{TEXTOS.painel.emAnaliseNoClube(tipo.nome, tipo.quantidade)}</Texto>
        ))}
      </View>
      <LinhaDeItem
        icone="receipt-outline"
        titulo={TEXTOS.painel.prestacoes}
        detalhe={resumoDasPrestacoes}
        aoTocar={
          veSaidas
            ? () => router.push({ pathname: '/financeiro', params: { opcao: 'saidas', fila: 'prestacao' } })
            : undefined
        }
      />
      <LinhaDeItem
        icone="alert-circle-outline"
        titulo={TEXTOS.painel.inadimplencia}
        detalhe={resumoDaInadimplencia}
        aoTocar={
          veCobrancas
            ? () =>
                router.push({ pathname: '/financeiro', params: { opcao: 'gestao', inadimplentes: '1' } })
            : undefined
        }
      />
    </Secao>
  )
}

const estilos = StyleSheet.create({ grupo: { gap: 4 } })
