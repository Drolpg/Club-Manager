import type { ReactNode } from 'react'

import { BlocoDeHoje } from './BlocoDeHoje'
import { BlocoDoMes } from './BlocoDoMes'
import type { DadosDoPainelCompleto } from './consultas'
import { DestaqueDoSaldo } from './DestaqueDoSaldo'
import { MinhasCobrancas } from './MinhasCobrancas'
import { ProximosEventos } from './ProximosEventos'
import { UltimosComunicados } from './UltimosComunicados'

export function PainelCompleto({
  painel,
  aoTrocarMes,
  atalhos,
}: {
  painel: DadosDoPainelCompleto
  aoTrocarMes: (mes: string) => void
  atalhos: ReactNode
}) {
  return (
    <>
      <DestaqueDoSaldo hoje={painel.hoje} />
      {atalhos}
      <BlocoDoMes painel={painel} aoTrocarMes={aoTrocarMes} />
      <BlocoDeHoje hoje={painel.hoje} />
      <ProximosEventos eventos={painel.proximos_eventos} />
      <UltimosComunicados comunicados={painel.ultimos_comunicados} />
      <MinhasCobrancas cobrancas={painel.minhas_cobrancas} />
    </>
  )
}
