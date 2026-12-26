import type { ReactNode } from 'react'
import type { SlotDeIcone } from '../api/marca'
import { Icone, type NomeDeIcone } from './Icone'

function SvgPadrao({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ? `icone-svg ${className}` : 'icone-svg'}
    >
      {children}
    </svg>
  )
}

const DESENHO_DO_MODULO: Record<SlotDeIcone, NomeDeIcone> = {
  inicio: 'casa',
  aprovacoes: 'check',
  financeiro: 'carteira',
  eventos: 'calendario',
  comunicacao: 'megafone',
  relatorios: 'grafico',
}

/** O ícone de um módulo, com o mesmo desenho do menu. `soPadrao` ignora o que o clube enviou. */
export function IconeModulo({ slot, soPadrao = false }: { slot: SlotDeIcone; soPadrao?: boolean }) {
  return <Icone nome={DESENHO_DO_MODULO[slot]} slot={soPadrao ? undefined : slot} />
}

export function IconeMenu({ className }: { className?: string }) {
  return (
    <SvgPadrao className={className}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </SvgPadrao>
  )
}

export function IconeFechar({ className }: { className?: string }) {
  return (
    <SvgPadrao className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </SvgPadrao>
  )
}

export function IconeEscudoPadrao({ className }: { className?: string }) {
  return (
    <SvgPadrao className={className}>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Z" />
    </SvgPadrao>
  )
}

export function IconeFiltro({ className }: { className?: string }) {
  return (
    <SvgPadrao className={className}>
      <path d="M3 5h18l-7 8v5l-4 2v-7L3 5Z" />
    </SvgPadrao>
  )
}

export function IconeSetaEsquerda({ className }: { className?: string }) {
  return (
    <SvgPadrao className={className}>
      <path d="m15 6-6 6 6 6" />
    </SvgPadrao>
  )
}

export function IconeSetaDireita({ className }: { className?: string }) {
  return (
    <SvgPadrao className={className}>
      <path d="m9 6 6 6-6 6" />
    </SvgPadrao>
  )
}

export function IconeSetaBaixo({ className }: { className?: string }) {
  return (
    <SvgPadrao className={className}>
      <path d="m6 9 6 6 6-6" />
    </SvgPadrao>
  )
}
