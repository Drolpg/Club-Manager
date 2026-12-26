import { useSessao } from '@/sessao/ProvedorDeSessao'
import { TEXTOS } from '@/textos'
import { Texto } from '@/ui'

/** Quem age no lugar do solicitante desativado precisa saber por quem o faz; a API é que decide quem pode. */
export function EmNomeDe({ solicitante }: { solicitante: { id: string; nome: string } }) {
  const { usuario } = useSessao()
  if (!usuario || usuario.id === solicitante.id) return null
  return <Texto>{TEXTOS.emNomeDe(solicitante.nome)}</Texto>
}
