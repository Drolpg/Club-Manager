// Os estilos do clube que a API publica (RF-190): variações com nome, um fundo e uma cor. As cores já vêm
// calculadas; o app só as aplica por cima das embutidas do fundo.
import type { components } from '@/api/esquema'
import type { BaseDoEstilo, Escolha, EscolhaDeEstilo } from '@/sessao/armazenamento'

import { MARCA_NEUTRA } from './marcaNeutra'
import { ehCor, temaDoApp, type Tema } from './tema'

export type EstiloPublicado = components['schemas']['EstiloDoClube']
export type EstiloDoClube = Omit<EstiloPublicado, 'base'> & { base: BaseDoEstilo }

/** O que pinta uma tela: o tema da pessoa, o estilo dela ou a prévia de um. */
export interface Aparencia {
  tema: Tema
  nomeDoTema: BaseDoEstilo
  marcaNoDestaque: string
}

export const BASES: readonly BaseDoEstilo[] = ['claro', 'escuro']

/** `null` quando não se sabe quais são: a marca não foi lida, ou a API é anterior aos estilos. */
export function estilosDaMarca(lista: unknown): EstiloDoClube[] | null {
  if (!Array.isArray(lista)) return null
  return (lista as EstiloDoClube[]).filter((estilo) => BASES.includes(estilo.base))
}

export const ehEstilo = (escolha: Escolha | null): escolha is EscolhaDeEstilo =>
  typeof escolha === 'object' && escolha !== null

export function aparenciaDoEstilo(
  base: BaseDoEstilo,
  cores: Pick<EstiloPublicado, 'tokens' | 'marca_no_destaque'>,
): Aparencia {
  return {
    tema: temaDoApp(cores.tokens, MARCA_NEUTRA.temas[base]),
    nomeDoTema: base,
    // O destaque é escuro nos dois fundos: a cor de reserva é a do tema escuro.
    marcaNoDestaque: ehCor(cores.marca_no_destaque)
      ? cores.marca_no_destaque
      : temaDoApp(undefined, MARCA_NEUTRA.temas.escuro).textoDestaque,
  }
}
