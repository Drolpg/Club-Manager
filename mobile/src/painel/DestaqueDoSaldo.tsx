import { StyleSheet, useWindowDimensions, View } from 'react-native'

import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { Destaque, Texto } from '@/ui'

import { BarraRepartida } from './BarraRepartida'
import type { DadosDoPainelCompleto } from './consultas'

// Acima disto, os dois valores não cabem lado a lado em 360 dp: cada um fica na própria linha (RNF-21).
const FONTE_MEDIA = 1.1

// O número principal de quem lê a gestão. Sem a proporção da API não há barra; os valores ficam (RNF-16).
export function DestaqueDoSaldo({ painel }: { painel: DadosDoPainelCompleto }) {
  const { tema } = useMarca()
  const { fontScale } = useWindowDimensions()
  const { hoje, mes, meses, do_mes: doMes } = painel
  const valores = [TEXTOS.painel.comprometido(reais(hoje.comprometido))]
  // A API de antes não manda o acumulado de hoje: ali vale o do mês corrente, e em outro mês não há nenhum.
  const acumulado: string | undefined =
    hoje.saldo_acumulado ?? (mes === meses.ate ? doMes.saldo_acumulado : undefined)
  if (acumulado !== undefined) valores.push(TEXTOS.painel.acumulado(reais(acumulado)))
  return (
    <Destaque rotulo={TEXTOS.painel.saldoLivre} valor={reais(hoje.saldo_livre)} testID="destaque">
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
      <View style={[estilos.valores, fontScale <= FONTE_MEDIA && estilos.numaLinha]}>
        {valores.map((texto) => (
          <Texto
            key={texto}
            variante="suave"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[estilos.valor, { color: tema.destaqueTextoSuave }]}
          >
            {texto}
          </Texto>
        ))}
      </View>
    </Destaque>
  )
}

const estilos = StyleSheet.create({
  barra: { marginTop: 14 },
  valores: { marginTop: 10, gap: 4 },
  numaLinha: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  valor: { flexShrink: 1 },
})
