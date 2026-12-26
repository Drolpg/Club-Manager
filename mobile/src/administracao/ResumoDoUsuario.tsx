import { TEXTOS } from '@/textos'

import type { Usuario } from './usuarios'

/** A situação, o papel e o cargo, como na lista e na tela do usuário. */
export function rotulosDoUsuario(usuario: Usuario) {
  const textos = TEXTOS.administracao
  const papel = textos.papeis[usuario.papel] ?? usuario.papel
  return {
    situacao: textos.situacoesDoUsuario[usuario.situacao] ?? usuario.situacao,
    tom: usuario.situacao === 'ATIVO' ? 'ok' : 'neutro',
    papelECargo: `${papel} · ${usuario.com_cargo ? textos.comCargo : textos.semCargo}`,
  } as const
}
