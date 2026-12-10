import { useLocalSearchParams } from 'expo-router'

import { useHistoricoDaRecorrencia } from '@/financeiro/consultas'
import { textoDaAcaoNoHistoricoRecorrencia } from '@/financeiro/rotulos'
import { TelaDeHistorico } from '@/financeiro/TelaDeHistorico'
import { TEXTOS } from '@/textos'

export default function HistoricoDaRecorrenciaTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const historico = useHistoricoDaRecorrencia(id)
  return (
    <TelaDeHistorico
      titulo={TEXTOS.historicoDaRecorrencia}
      historico={historico}
      textoDaAcao={textoDaAcaoNoHistoricoRecorrencia}
      testIDLista="historico-da-recorrencia"
    />
  )
}
