import { useEffect, useRef, type ReactNode } from 'react'

/** O resultado que entra no lugar do formulário: recebe o foco, que sumiria junto com o botão de enviar. */
export function Desfecho({ children }: { children: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null)
  useEffect(() => caixa.current?.focus(), [])
  return (
    <div ref={caixa} tabIndex={-1} className="pilha desfecho">
      {children}
    </div>
  )
}
