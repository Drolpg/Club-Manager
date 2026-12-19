import { TEXTOS } from '@/textos'
import { Selo, Texto } from '@/ui'

import type { Usuario } from './usuarios'

/** A situação, o papel e o cargo, como na lista e na tela do usuário. */
export function ResumoDoUsuario({ usuario }: { usuario: Usuario }) {
  const textos = TEXTOS.administracao
  const papel = textos.papeis[usuario.papel] ?? usuario.papel
  return (
    <>
      <Selo
        texto={textos.situacoesDoUsuario[usuario.situacao] ?? usuario.situacao}
        tom={usuario.situacao === 'ATIVO' ? 'ok' : 'neutro'}
      />
      <Texto>{`${papel} · ${usuario.com_cargo ? textos.comCargo : textos.semCargo}`}</Texto>
    </>
  )
}
