import { StyleSheet, View } from 'react-native'

import { dataCurta } from '@/notificacoes/caixa'
import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

import type { RegistroDoHistorico } from './consultas'
import { textoDaAcaoNoHistorico } from './rotulos'

export function Historico({ registros }: { registros: RegistroDoHistorico[] }) {
  return (
    <View testID="historico">
      <Secao titulo={TEXTOS.historicoTitulo}>
        {registros.map((registro) => {
          const quem = `${textoDaAcaoNoHistorico(registro.acao)} — ${registro.ator?.nome ?? TEXTOS.sistema}`
          return (
            <View key={`${registro.acao}-${registro.criado_em}`} style={estilos.registro}>
              <Texto>{registro.justificativa ? `${quem}: ${registro.justificativa}` : quem}</Texto>
              <Texto variante="suave">{dataCurta(registro.criado_em)}</Texto>
            </View>
          )
        })}
      </Secao>
    </View>
  )
}

const estilos = StyleSheet.create({ registro: { gap: 2 } })
