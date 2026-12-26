import { useLocalSearchParams } from 'expo-router'

import { useHistoricoDaSuspensao } from '@/financeiro/consultas'
import { textoDaAcaoNoHistoricoSuspensao } from '@/financeiro/rotulos'
import { TelaDeHistorico } from '@/financeiro/TelaDeHistorico'
import { TEXTOS } from '@/textos'

export default function HistoricoDaSuspensaoTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const historico = useHistoricoDaSuspensao(id)
  return (
    <TelaDeHistorico
      titulo={TEXTOS.historicoDaSuspensao}
      historico={historico}
      textoDaAcao={textoDaAcaoNoHistoricoSuspensao}
      testIDLista="historico-da-suspensao"
    />
  )
}
