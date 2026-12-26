import type { ReactNode } from 'react'

import { BlocoDeHoje } from './BlocoDeHoje'
import { EntradasESaidas, NumerosDoMes, TrocaDeMes } from './BlocoDoMes'
import type { DadosDoPainelCompleto } from './consultas'
import { DestaqueDoSaldo } from './DestaqueDoSaldo'
import { MinhasCobrancas } from './MinhasCobrancas'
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
      <DestaqueDoSaldo painel={painel} />
      {atalhos}
      <EntradasESaidas painel={painel} />
      <TrocaDeMes painel={painel} aoTrocarMes={aoTrocarMes} />
      <BlocoDeHoje painel={painel} />
      <NumerosDoMes painel={painel} />
      <UltimosComunicados comunicados={painel.ultimos_comunicados} />
      <MinhasCobrancas cobrancas={painel.minhas_cobrancas} />
    </>
  )
}
