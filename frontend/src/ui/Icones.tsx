import type { ReactNode } from 'react'
import type { SlotDeIcone } from '../api/marca'
import { useMarcaOpcional } from '../marca'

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

function svgDoSlot(slot: SlotDeIcone, className?: string) {
  switch (slot) {
    case 'inicio':
      return (
        <SvgPadrao className={className}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V20h14V9.5" />
          <path d="M9.5 20v-6h5v6" />
        </SvgPadrao>
      )
    case 'aprovacoes':
      return (
        <SvgPadrao className={className}>
          <circle cx="12" cy="12" r="9" />
          <path d="m8.5 12.5 2.5 2.5 4.5-5" />
        </SvgPadrao>
      )
    case 'financeiro':
      return (
        <SvgPadrao className={className}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M3 10h18" />
          <path d="M7 15h4" />
        </SvgPadrao>
      )
    case 'eventos':
      return (
        <SvgPadrao className={className}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </SvgPadrao>
      )
    case 'comunicacao':
      return (
        <SvgPadrao className={className}>
          <path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H8l-4 3V6a1 1 0 0 1 1-1Z" />
        </SvgPadrao>
      )
    case 'relatorios':
      return (
        <SvgPadrao className={className}>
          <path d="M4 20h16" />
          <path d="M7 16v-5M12 16V7M17 16v-8" />
        </SvgPadrao>
      )
  }
}

export function IconeModulo({
  slot,
  url,
  className,
}: {
  slot: SlotDeIcone
  url?: string | null
  className?: string
}) {
  const contexto = useMarcaOpcional()
  const urlFinal = url !== undefined ? url : (contexto?.marca.icones[slot] ?? null)
  if (urlFinal) {
    return (
      <img
        src={urlFinal}
        alt=""
        aria-hidden="true"
        className={className ? `icone-modulo ${className}` : 'icone-modulo'}
      />
    )
  }
  return svgDoSlot(slot, className)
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

export function IconePersonalizacao({ className }: { className?: string }) {
  return (
    <SvgPadrao className={className}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="9" cy="10" r="1" />
      <circle cx="15" cy="10" r="1" />
      <circle cx="9.5" cy="14.5" r="1" />
      <path d="M14.5 14.5a2 2 0 0 1 2 2" />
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

export function IconeAdministracao({ className }: { className?: string }) {
  return (
    <SvgPadrao className={className}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 19.5c0-3 2.7-5 6-5s6 2 6 5" />
      <path d="M16.5 6.5a3 3 0 0 1 0 5" />
      <path d="M18 14.8c2 .5 3.5 2 3.5 4.7" />
    </SvgPadrao>
  )
}
