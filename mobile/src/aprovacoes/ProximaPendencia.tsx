import { router } from 'expo-router'

import { TEXTOS } from '@/textos'
import { Botao } from '@/ui'

import { useFila } from './consultas'

// Depois de decidir, leva à próxima da fila sem passar pela lista. Qual é a próxima quem diz é a API, na
// ordem dela (RF-044); sem outra, ou se a fila falhar, volta às pendências.
export function ProximaPendencia({ decidida }: { decidida: string }) {
  const fila = useFila()
  // A fila guardada é a de antes da decisão: espera a nova.
  if (fila.isFetching) return null
  const proxima = fila.isError ? undefined : fila.data?.find((item) => item.id !== decidida)
  if (!proxima) {
    return (
      <Botao
        rotulo={TEXTOS.voltarAsPendencias}
        variante="secundario"
        aoTocar={() => router.dismissTo({ pathname: '/aprovacoes', params: { opcao: 'pendencias' } })}
        testID="voltar-as-pendencias"
      />
    )
  }
  return (
    <Botao
      rotulo={TEXTOS.proximaPendencia}
      aoTocar={() =>
        router.replace({ pathname: '/solicitacao/[id]', params: { id: proxima.id, de: 'aprovacoes' } })
      }
      testID="proxima-pendencia"
    />
  )
}
