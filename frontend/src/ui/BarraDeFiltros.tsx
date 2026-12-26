import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { IconeFiltro, IconeSetaBaixo } from './Icones'

const LIMITE_CONTEUDO_FILTROS_PX = 720

function rotuloFiltros(ativos?: number): string {
  if (ativos === 1) return 'Filtros (1 ativo)'
  if (ativos && ativos > 1) return `Filtros (${ativos} ativos)`
  return 'Filtros'
}

function estadoInicialAberto(): boolean {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia(`(min-width: ${LIMITE_CONTEUDO_FILTROS_PX}px)`).matches
  }
  return true
}

export function BarraDeFiltros({
  rotulo = 'Filtros',
  ativos,
  aoEnviar,
  className,
  children,
}: {
  rotulo?: string
  ativos?: number
  aoEnviar?: (evento: FormEvent<HTMLFormElement>) => void
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDetailsElement>(null)
  const [aberto, definirAberto] = useState(estadoInicialAberto)

  useEffect(() => {
    const elemento = ref.current
    const alvo = elemento?.closest('.conteudo-principal') ?? elemento?.parentElement
    if (typeof ResizeObserver === 'function' && alvo) {
      let ultimoLargo: boolean | null = null
      const obs = new ResizeObserver((entradas) => {
        for (const entrada of entradas) {
          if (entrada.contentRect.width > 0) {
            const largo = entrada.contentRect.width >= LIMITE_CONTEUDO_FILTROS_PX
            if (largo !== ultimoLargo) {
              ultimoLargo = largo
              definirAberto(largo)
            }
          }
        }
      })
      obs.observe(alvo)
      return () => obs.disconnect()
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mq = window.matchMedia(`(min-width: ${LIMITE_CONTEUDO_FILTROS_PX}px)`)
      const aoMudar = (ev: MediaQueryListEvent) => definirAberto(ev.matches)
      mq.addEventListener('change', aoMudar)
      return () => mq.removeEventListener('change', aoMudar)
    }
    return undefined
  }, [])

  function enviar(evento: FormEvent<HTMLFormElement>) {
    if (aoEnviar) aoEnviar(evento)
    else evento.preventDefault()
  }

  return (
    <details
      ref={ref}
      open={aberto}
      className={className ? `ds-filtros-recolhivel ${className}` : 'ds-filtros-recolhivel'}
      onToggle={(ev) => definirAberto(ev.currentTarget.open)}
    >
      <summary className="ds-filtros-resumo">
        <span className="ds-filtros-titulo">
          <IconeFiltro />
          <span>{rotuloFiltros(ativos)}</span>
        </span>
        <IconeSetaBaixo />
      </summary>
      <form className="ds-filtros" aria-label={rotulo} onSubmit={enviar}>
        {children}
      </form>
    </details>
  )
}
