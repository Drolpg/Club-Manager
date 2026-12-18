import type { ComponentProps } from 'react'

import { Texto } from '@/ui'

type PropsDoTexto = Omit<ComponentProps<typeof Texto>, 'children'> & { children: string }

// Único componente que mostra texto livre de comunicado, comentário ou motivo: recebe só string pura, sem
// interpretar marcação nem HTML, preservando as quebras de linha como texto (RNF-07).
export function TextoLivre({ children, ...resto }: PropsDoTexto) {
  return <Texto {...resto}>{children}</Texto>
}
