import { router } from 'expo-router'

import { TEXTOS } from '@/textos'
import { LinhaDeItem, Secao } from '@/ui'

// Os comunicados que apontam para o documento: cada título abre o comunicado, que tem tela própria (RF-167).
// É navegação: a API decide se o usuário ainda o pode ver.
export function ComunicadosQueIndexam({ comunicados }: { comunicados: { id: string; titulo: string }[] }) {
  if (comunicados.length === 0) return null
  return (
    <Secao titulo={TEXTOS.comunicadosQueIndexam} tipo="linhas">
      {comunicados.map((comunicado) => (
        <LinhaDeItem
          key={comunicado.id}
          icone="megaphone-outline"
          titulo={comunicado.titulo}
          aoTocar={() => router.push({ pathname: '/comunicado/[id]', params: { id: comunicado.id } })}
          testID={`documento-comunicado-${comunicado.id}`}
        />
      ))}
    </Secao>
  )
}
