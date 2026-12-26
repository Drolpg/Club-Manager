import { FalhaComNovaTentativa } from './componentes'
import { mensagemDoErro } from './mensagens'
import type { Opcoes } from './useOpcoes'

/** Diz que as opções não vieram e deixa pedi-las de novo. Sem `frase`, vale o motivo que a API deu. */
export function FalhaDasOpcoes({ opcoes, frase }: { opcoes: Opcoes<unknown>; frase?: string }) {
  if (!opcoes.falha) return null
  return (
    <FalhaComNovaTentativa aoTentar={opcoes.tentarDeNovo}>
      {frase ?? mensagemDoErro(opcoes.falha)}
    </FalhaComNovaTentativa>
  )
}
