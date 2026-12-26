import { Texto } from './Texto'

/** O texto de ajuda de um controle. O leitor de tela o fala junto do controle, e não de novo aqui. */
export function Dica({ texto }: { texto: string }) {
  return (
    <Texto variante="suave" importantForAccessibility="no">
      {texto}
    </Texto>
  )
}
