import { StyleSheet, View } from 'react-native'

import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Linha, Secao, Texto } from '@/ui'

import { BarraRepartida } from './BarraRepartida'
import type { DadosDoPainelCompleto } from './consultas'

export function BlocoDeHoje({ hoje }: { hoje: DadosDoPainelCompleto['hoje'] }) {
  const validacao = hoje.pendencias_de_validacao
  const aprovacao = hoje.pendencias_de_aprovacao
  const prestacoes = hoje.prestacoes_pendentes
  const inadimplencia = hoje.inadimplencia
  const aguardando = TEXTOS.painel.aguardandoPrestacao(prestacoes.aguardando)
  const demais = TEXTOS.painel.atrasoEConferencia(prestacoes.em_atraso, prestacoes.em_conferencia)
  const resumoDasPrestacoes = `${aguardando}, ${demais}`

  return (
    <Secao titulo={TEXTOS.painel.hoje(dataDaApi(hoje.data))}>
      <Linha rotulo={TEXTOS.painel.saldoLivre} valor={reais(hoje.saldo_livre)} />
      <Linha rotulo={TEXTOS.painel.comprometido} valor={reais(hoje.comprometido)} />
      {hoje.proporcao && (
        <View style={estilos.grupo}>
          <Texto variante="forte">{TEXTOS.painel.graficoDoSaldo}</Texto>
          <BarraRepartida
            testID="grafico-do-saldo"
            series={[
              { nome: TEXTOS.painel.saldoLivre, cor: 'marcaPrimaria', parte: hoje.proporcao.saldo_livre },
              { nome: TEXTOS.painel.comprometido, cor: 'aviso', parte: hoje.proporcao.comprometido },
            ]}
          />
        </View>
      )}
      <Linha
        rotulo={TEXTOS.painel.emValidacao}
        valor={TEXTOS.painel.pagamentosEEntradas(
          validacao.pagamentos.quantidade,
          reais(validacao.pagamentos.total),
          validacao.entradas.quantidade,
          reais(validacao.entradas.total),
        )}
      />
      <View style={estilos.grupo}>
        <Texto variante="suave">{TEXTOS.painel.aprovacoes}</Texto>
        <Texto>{TEXTOS.painel.naSuaFila(aprovacao.minha_fila)}</Texto>
        {aprovacao.por_tipo.map((tipo) => (
          <Texto key={tipo.tipo}>{TEXTOS.painel.emAnaliseNoClube(tipo.nome, tipo.quantidade)}</Texto>
        ))}
      </View>
      <Linha rotulo={TEXTOS.painel.prestacoes} valor={resumoDasPrestacoes} />
      <Linha
        rotulo={TEXTOS.painel.inadimplencia}
        valor={TEXTOS.painel.inadimplentes(
          inadimplencia.cobrancas,
          inadimplencia.devedores,
          reais(inadimplencia.total),
        )}
      />
    </Secao>
  )
}

const estilos = StyleSheet.create({ grupo: { gap: 4 } })
