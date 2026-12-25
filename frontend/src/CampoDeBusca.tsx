import { useEffect, useRef, useState } from 'react'
import { Campo } from './componentes'

const ESPERA_MS = 400

/**
 * Um texto que filtra uma lista. A consulta espera uma pausa na digitação; Enter e sair do campo não esperam, e o
 * Enter não envia o formulário em volta. Abaixo do `minimo` de letras, vale como busca vazia.
 */
export function CampoDeBusca({
  rotulo,
  valor,
  aoBuscar,
  minimo = 1,
  maxLength,
}: {
  rotulo: string
  /** A busca que está valendo. Se muda por fora, o campo acompanha. */
  valor: string
  aoBuscar: (texto: string) => void
  minimo?: number
  maxLength?: number
}) {
  const [texto, definirTexto] = useState(valor)
  const [aplicado, definirAplicado] = useState(valor)
  if (aplicado !== valor) {
    definirAplicado(valor)
    definirTexto(valor)
  }

  const limpo = texto.trim()
  const pedido = limpo.length >= minimo ? limpo : ''

  function aplicar() {
    if (pedido === valor) return
    definirAplicado(pedido)
    aoBuscar(pedido)
  }

  // Sempre a versão mais recente: os outros filtros podem mudar durante a espera.
  const aplicarAtual = useRef(aplicar)
  useEffect(() => {
    aplicarAtual.current = aplicar
  })
  useEffect(() => {
    if (pedido === valor) return
    const espera = setTimeout(() => aplicarAtual.current(), ESPERA_MS)
    return () => clearTimeout(espera)
  }, [pedido, valor])

  return (
    <Campo
      rotulo={rotulo}
      type="search"
      maxLength={maxLength}
      value={texto}
      aoMudar={definirTexto}
      onBlur={aplicar}
      onKeyDown={(evento) => {
        if (evento.key !== 'Enter') return
        evento.preventDefault()
        aplicar()
      }}
    />
  )
}
