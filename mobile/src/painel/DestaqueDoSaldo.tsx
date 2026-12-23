import { StyleSheet, View } from 'react-native'

import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { Destaque, Texto } from '@/ui'

import { BarraRepartida } from './BarraRepartida'
import type { DadosDoPainelCompleto } from './consultas'

// O número principal de quem lê a gestão. Sem a proporção da API não há barra; os valores ficam (RNF-16).
export function DestaqueDoSaldo({ hoje }: { hoje: DadosDoPainelCompleto['hoje'] }) {
  const { tema } = useMarca()
  const suave = { color: tema.destaqueTextoSuave }
  return (
    <Destaque rotulo={TEXTOS.painel.saldoLivre} valor={reais(hoje.saldo_livre)} testID="destaque">
      {hoje.proporcao && (
        <View style={estilos.grafico}>
          <Texto variante="suave" style={suave}>
            {TEXTOS.painel.graficoDoSaldo}
          </Texto>
          <BarraRepartida
            testID="grafico-do-saldo"
            noDestaque
            series={[
              { nome: TEXTOS.painel.saldoLivre, cor: 'destaqueAcao', parte: hoje.proporcao.saldo_livre },
              { nome: TEXTOS.painel.comprometido, cor: 'destaqueAviso', parte: hoje.proporcao.comprometido },
            ]}
          />
        </View>
      )}
      <View>
        <Texto variante="suave" style={suave}>
          {TEXTOS.painel.comprometido}
        </Texto>
        <Texto variante="forte" style={{ color: tema.destaqueTexto }}>
          {reais(hoje.comprometido)}
        </Texto>
      </View>
    </Destaque>
  )
}

const estilos = StyleSheet.create({ grafico: { gap: 8 } })
