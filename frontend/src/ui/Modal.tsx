import { useEffect, useId, type ReactNode } from 'react'
import { IconeFechar } from './Icones'

interface ModalProps {
  aberto: boolean
  titulo: string
  aoFechar: () => void
  children: ReactNode
}

export function Modal({ aberto, titulo, aoFechar, children }: ModalProps) {
  const tituloId = useId()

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
      <div className="ds-modal" role="dialog" aria-modal="true" aria-labelledby={tituloId}>
        <header className="ds-modal-cabecalho">
          <h2 id={tituloId}>{titulo}</h2>
          <button type="button" className="ds-modal-fechar" aria-label="Fechar" onClick={aoFechar}>
            <IconeFechar />
          </button>
        </header>
        <div className="ds-modal-corpo">{children}</div>
      </div>
    </div>
  )
}
