import { StyleSheet, View } from 'react-native'

import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { Destaque, IconeDeInformacao, Texto, useLetraGrande, type Explicacao } from '@/ui'

import { BarraRepartida } from './BarraRepartida'
import type { DadosDoPainelCompleto } from './consultas'

const textos = TEXTOS.painel
const explicacoes = TEXTOS.explicacoes.campos

// A conta do saldo de hoje, que termina no livre, o maior número: é o que dá para gastar. Os três valores vêm
// da API. Sem a proporção não há barra; a conta fica (RNF-16).
export function DestaqueDoSaldo({ painel }: { painel: DadosDoPainelCompleto }) {
  const { tema } = useMarca()
  const { hoje, mes, meses, do_mes: doMes } = painel
  // A API de antes não manda o acumulado de hoje: ali vale o do mês corrente, e em outro mês não há nenhum.
  const acumulado: string | undefined =
    hoje.saldo_acumulado ?? (mes === meses.ate ? doMes.saldo_acumulado : undefined)
  return (
    <Destaque
      testID="destaque"
      topo={
        <View style={[estilos.conta, { borderBottomColor: tema.destaqueBorda }]}>
          {acumulado !== undefined && (
            <Parte nome={textos.acumulado} valor={reais(acumulado)} informacao={explicacoes.saldoAcumulado} />
          )}
          <Parte
            nome={acumulado === undefined ? textos.comprometido : textos.menosComprometido}
            valor={reais(hoje.comprometido)}
            informacao={explicacoes.comprometido}
          />
        </View>
      }
      rotulo={textos.saldoLivre}
      informacao={explicacoes.saldoLivre}
      valor={reais(hoje.saldo_livre)}
    >
      {hoje.proporcao && (
        <View style={estilos.barra}>
          <BarraRepartida
            testID="grafico-do-saldo"
            noDestaque
            series={[
              { nome: 'saldo-livre', cor: 'destaqueAcao', parte: hoje.proporcao.saldo_livre },
              { nome: 'comprometido', cor: 'destaqueAviso', parte: hoje.proporcao.comprometido },
            ]}
          />
        </View>
      )}
    </Destaque>
  )
}

function Parte({ nome, valor, informacao }: { nome: string; valor: string; informacao: Explicacao }) {
  const { tema } = useMarca()
  // Com a letra grande, o valor desce para baixo do nome (RNF-21).
  const letraGrande = useLetraGrande()
  return (
    <View style={estilos.parte}>
      <View
        accessible
        accessibilityLabel={textos.parteDoSaldo(nome, valor)}
        style={[estilos.nomeEValor, !letraGrande && estilos.numaLinha]}
      >
        <Texto variante="suave" style={{ color: tema.destaqueTextoSuave }}>
          {nome}
        </Texto>
        <Texto
          variante="numero"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[estilos.valor, { color: tema.destaqueTexto }]}
        >
          {valor}
        </Texto>
      </View>
      <IconeDeInformacao informacao={informacao} cor="destaqueTextoSuave" />
    </View>
  )
}

const estilos = StyleSheet.create({
  conta: { borderBottomWidth: 1, paddingBottom: 6, marginBottom: 6 },
  parte: { flexDirection: 'row', alignItems: 'center' },
  nomeEValor: { flex: 1 },
  numaLinha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  valor: { flexShrink: 1 },
  barra: { marginTop: 14 },
})
