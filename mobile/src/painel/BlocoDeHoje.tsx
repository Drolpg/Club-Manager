import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { useVeSolicitacoes } from '@/aprovacoes/acoesGerais'
import { useVeEventos } from '@/eventos/acoesGerais'
import { useVeCobrancas, useVeEntradas, useVeSaidas } from '@/financeiro/acoesGerais'
import { dataDaApi, dataDoInicio, horaDoInicio } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Botao, Cartao, LinhaDeItem, Texto } from '@/ui'

import type { DadosDoPainelCompleto } from './consultas'

const textos = TEXTOS.painel

// O nome de um grupo de linhas dentro do cartão: discreto, mas ainda um título para o leitor de tela.
function Legenda({ children }: { children: string }) {
  return (
    <Texto variante="suave" accessibilityRole="header" style={estilos.legenda}>
      {children}
    </Texto>
  )
}

// As pendências de hoje e os próximos eventos num cartão só. Onde a API manda várias contagens e nenhum
// total, a linha fica sem número à direita: o app não soma (RNF-16).
export function BlocoDeHoje({ painel }: { painel: DadosDoPainelCompleto }) {
  const veSolicitacoes = useVeSolicitacoes()
  const veSaidas = useVeSaidas()
  const veCobrancas = useVeCobrancas()
  const veEntradas = useVeEntradas()
  const veEventos = useVeEventos()
  const { hoje, proximos_eventos: eventos } = painel
  const validacao = hoje.pendencias_de_validacao
  // A linha junta duas listas: leva à dos pagamentos ou, quando só há entradas a validar, à de entradas.
  const soEntradas = validacao.pagamentos.quantidade === 0 && validacao.entradas.quantidade > 0
  const paraValidar = soEntradas ? 'entradas' : 'gestao'
  const veParaValidar = soEntradas ? veEntradas : veCobrancas
  const { minha_fila: minhaFila, por_tipo: porTipo } = hoje.pendencias_de_aprovacao
  const prestacoes = hoje.prestacoes_pendentes
  const inadimplencia = hoje.inadimplencia
  const aguardando = textos.aguardandoPrestacao(prestacoes.aguardando)
  const demais = textos.atrasoEConferencia(prestacoes.em_atraso, prestacoes.em_conferencia)

  const linhasDosEventos = eventos.map((evento) => (
    <LinhaDeItem
      icone="calendar-outline"
      key={evento.id}
      titulo={evento.titulo}
      detalhe={textos.eventoEm(
        dataDoInicio(evento.inicio),
        horaDoInicio(evento.inicio),
        evento.categoria_nome,
      )}
      aoTocar={() => router.push({ pathname: '/evento/[id]', params: { id: evento.id } })}
    />
  ))
  const [primeiroEvento, ...outrosEventos] = linhasDosEventos

  return (
    <Cartao tipo="linhas" testID="pendencias">
      <View>
        <Legenda>{textos.hoje(dataDaApi(hoje.data))}</Legenda>
        <LinhaDeItem
          icone="checkbox-outline"
          titulo={textos.fila}
          detalhe={veSolicitacoes ? textos.toqueParaDecidir : undefined}
          valor={String(minhaFila)}
          rotulo={textos.naSuaFila(minhaFila)}
          aoTocar={
            veSolicitacoes
              ? () => router.dismissTo({ pathname: '/aprovacoes', params: { opcao: 'pendencias' } })
              : undefined
          }
        />
        {porTipo.length > 0 && (
          <Texto variante="suave" style={estilos.porTipo}>
            {textos.emAnalise(porTipo)}
          </Texto>
        )}
      </View>
      <LinhaDeItem
        icone="wallet-outline"
        titulo={textos.emValidacao}
        detalhe={textos.pagamentosEEntradas(
          validacao.pagamentos.quantidade,
          reais(validacao.pagamentos.total),
          validacao.entradas.quantidade,
          reais(validacao.entradas.total),
        )}
        aoTocar={
          veParaValidar
            ? () =>
                router.dismissTo({
                  pathname: '/financeiro',
                  params: { opcao: paraValidar, situacao: 'EM_VALIDACAO' },
                })
            : undefined
        }
      />
      <LinhaDeItem
        icone="receipt-outline"
        titulo={textos.prestacoes}
        detalhe={`${aguardando}, ${demais}`}
        aoTocar={
          veSaidas
            ? () =>
                router.dismissTo({ pathname: '/financeiro', params: { opcao: 'saidas', fila: 'prestacao' } })
            : undefined
        }
      />
      <LinhaDeItem
        icone="alert-circle-outline"
        titulo={textos.inadimplencia}
        detalhe={textos.inadimplentes(inadimplencia.cobrancas, inadimplencia.devedores)}
        valor={reais(inadimplencia.total)}
        corDoValor="erro"
        aoTocar={
          veCobrancas
            ? () =>
                router.dismissTo({ pathname: '/financeiro', params: { opcao: 'gestao', inadimplentes: '1' } })
            : undefined
        }
      />
      <View>
        <Legenda>{textos.proximosEventos}</Legenda>
        {primeiroEvento ?? <Texto style={estilos.vazio}>{textos.nenhumProximoEvento}</Texto>}
      </View>
      {outrosEventos}
      {veEventos && (
        <Botao rotulo={textos.verEventos} variante="link" aoTocar={() => router.push('/eventos')} />
      )}
    </Cartao>
  )
}

const estilos = StyleSheet.create({
  legenda: { paddingTop: 10 },
  // Alinhado ao título da linha: o círculo de 42 e o espaço de 12.
  porTipo: { paddingLeft: 54, paddingBottom: 12 },
  vazio: { paddingVertical: 12 },
})
