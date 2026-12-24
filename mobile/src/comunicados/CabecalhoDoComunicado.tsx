import { TEXTOS } from '@/textos'
import { Cartao } from '@/ui'

import type { Comunicado } from './consultas'
import { TextoLivre } from './TextoLivre'

// Os dados do comunicado como a API devolve (o título e a data ficam no destaque): o aviso de despublicado com
// o motivo e o texto inteiro, só como texto (RNF-07).
export function CabecalhoDoComunicado({ comunicado }: { comunicado: Comunicado }) {
  return (
    <Cartao testID="comunicado-cabecalho">
      {comunicado.despublicado && (
        <TextoLivre variante="forte" testID="comunicado-despublicado">
          {TEXTOS.despublicadoPor(
            comunicado.despublicado.por?.nome ?? TEXTOS.alguem,
            comunicado.despublicado.motivo,
          )}
        </TextoLivre>
      )}
      <TextoLivre testID="comunicado-texto">{comunicado.texto}</TextoLivre>
    </Cartao>
  )
}
