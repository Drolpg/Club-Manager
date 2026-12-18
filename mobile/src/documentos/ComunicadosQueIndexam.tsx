import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

// Os comunicados que apontam para o documento: só os títulos, sem toque (o comunicado tem tela própria
// à parte).
export function ComunicadosQueIndexam({ comunicados }: { comunicados: { id: string; titulo: string }[] }) {
  if (comunicados.length === 0) return null
  return (
    <Secao titulo={TEXTOS.comunicadosQueIndexam}>
      {comunicados.map((comunicado) => (
        <Texto key={comunicado.id}>{comunicado.titulo}</Texto>
      ))}
    </Secao>
  )
}
