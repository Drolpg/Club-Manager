import { View } from 'react-native'

import type { components } from '@/api/esquema'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Linha, Secao } from '@/ui'

type Visao = components['schemas']['VisaoDoCaixa']

// As três cifras como a API devolve: o app não soma nem compara.
export function VisaoDoCaixa({ visao }: { visao: Visao }) {
  return (
    <View testID="visao-do-caixa">
      <Secao titulo={TEXTOS.visaoDoCaixa}>
        <Linha rotulo={TEXTOS.entradasValidadas} valor={reais(visao.total_entradas_validadas)} />
        <Linha rotulo={TEXTOS.saidasLiquidadas} valor={reais(visao.total_saidas_liquidadas)} />
        <Linha
          rotulo={TEXTOS.comprometido}
          valor={reais(visao.total_comprometido)}
          informacao={TEXTOS.explicacoes.campos.comprometido}
        />
      </Secao>
    </View>
  )
}
