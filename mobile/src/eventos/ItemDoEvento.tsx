import { router } from 'expo-router'

import { dataDoInicio, horaDoInicio } from '@/formatos/data'
import { TEXTOS } from '@/textos'
import { CartaoTocavel, CorpoDoRegistro } from '@/ui'

import type { EventoDoCalendario } from './agenda'
import { textoDaSituacaoDoEvento, tomDaSituacaoDoEvento } from './rotulos'

// Um evento tocável. No calendário mostra a hora e o local (o dia está no cabeçalho); na lista, a data, a
// hora, o local e a situação. O dia e a hora são recortados do texto da API.
export function ItemDoEvento({ item, modo }: { item: EventoDoCalendario; modo: 'calendario' | 'lista' }) {
  const data = dataDoInicio(item.inicio)
  const hora = horaDoInicio(item.inicio)
  const linha =
    modo === 'calendario'
      ? TEXTOS.horaELocal(hora, item.local)
      : TEXTOS.dataHoraELocal(data, hora, item.local)
  const situacao = textoDaSituacaoDoEvento(item.situacao)
  const selos = {
    lista: [{ texto: situacao, tom: tomDaSituacaoDoEvento(item.situacao) }],
    calendario: item.situacao === 'REALIZADO' ? [{ texto: TEXTOS.realizado, tom: 'ok' as const }] : [],
  }[modo]
  return (
    <CartaoTocavel
      rotulo={[item.titulo, TEXTOS.dataHoraELocal(data, hora, item.local), item.categoria_nome]
        .concat(modo === 'lista' || item.situacao === 'REALIZADO' ? [situacao] : [])
        .join(', ')}
      aoTocar={() => router.push({ pathname: '/evento/[id]', params: { id: item.id } })}
      testID={`evento-${item.id}`}
    >
      <CorpoDoRegistro
        titulo={item.titulo}
        detalhes={[[linha], [item.categoria_nome]]}
        selos={selos}
        testID={`corpo-${item.id}`}
      />
    </CartaoTocavel>
  )
}
