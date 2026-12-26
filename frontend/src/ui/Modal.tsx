import { useEffect, useId, useRef, type KeyboardEvent as TeclaNoDialogo, type ReactNode } from 'react'
import { IconeFechar } from './Icones'

interface ModalProps {
  aberto: boolean
  titulo: string
  aoFechar: () => void
  children: ReactNode
}

const FOCAVEIS =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'

/** O Tab dá a volta dentro do diálogo: o que está atrás dele não recebe o foco. */
function prenderTab(evento: TeclaNoDialogo<HTMLDivElement>) {
  if (evento.key !== 'Tab') return
  const caixa = evento.currentTarget
  const focaveis = caixa.querySelectorAll<HTMLElement>(FOCAVEIS)
  const primeiro = focaveis[0]
  const ultimo = focaveis[focaveis.length - 1]
  const atual = document.activeElement
  if (evento.shiftKey && (atual === primeiro || atual === caixa)) {
    evento.preventDefault()
    ultimo?.focus()
  } else if (!evento.shiftKey && atual === ultimo) {
    evento.preventDefault()
    primeiro?.focus()
  }
}

/** O diálogo do site. Ao abrir, recebe o foco; ao fechar, devolve o foco a quem o abriu. */
export function Modal({ aberto, titulo, aoFechar, children }: ModalProps) {
  const tituloId = useId()
  const corpoId = useId()
  const caixaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return
    const quemAbriu = document.activeElement
    caixaRef.current?.focus()
    return () => {
      if (quemAbriu instanceof HTMLElement) quemAbriu.focus()
    }
  }, [aberto])

  useEffect(() => {
    if (!aberto) return
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') aoFechar()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aberto, aoFechar])

  if (!aberto) return null

  return (
    <div
      className="ds-modal-fundo"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) aoFechar()
      }}
    >
      <div
        ref={caixaRef}
        className="ds-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={corpoId}
        tabIndex={-1}
        onKeyDown={prenderTab}
      >
        <header className="ds-modal-cabecalho">
          <h2 id={tituloId}>{titulo}</h2>
          <button type="button" className="ds-modal-fechar" aria-label="Fechar" onClick={aoFechar}>
            <IconeFechar />
          </button>
        </header>
        <div id={corpoId} className="ds-modal-corpo">
          {children}
        </div>
      </div>
    </div>
  )
}
