import { BlocoDeHoje } from './BlocoDeHoje'
import { BlocoDoMes } from './BlocoDoMes'
import type { DadosDoPainelCompleto } from './consultas'
import { MinhasCobrancas } from './MinhasCobrancas'
import { ProximosEventos } from './ProximosEventos'
import { UltimosComunicados } from './UltimosComunicados'

export function PainelCompleto({
  painel,
  aoTrocarMes,
}: {
  painel: DadosDoPainelCompleto
  aoTrocarMes: (mes: string) => void
}) {
  return (
    <>
      <BlocoDoMes painel={painel} aoTrocarMes={aoTrocarMes} />
      <BlocoDeHoje hoje={painel.hoje} />
      <ProximosEventos eventos={painel.proximos_eventos} />
      <UltimosComunicados comunicados={painel.ultimos_comunicados} />
      <MinhasCobrancas cobrancas={painel.minhas_cobrancas} />
    </>
  )
}
