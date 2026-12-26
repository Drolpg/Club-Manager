import { useId, useRef, useState } from 'react'
import { financeiro } from './api/financeiro'
import { useChaveDeEnvio } from './useChaveDeEnvio'

/**
 * A cotação escolhida num formulário. `enviar` a manda à API e devolve o ID dela, ou o da `atual` se nenhuma
 * foi escolhida. A já aceita não vai outra vez quando o pedido é repetido.
 */
// oxlint-disable-next-line react/only-export-components
export function useCotacao(atual: string | null = null) {
  const [arquivo, definirArquivo] = useState<File | null>(null)
  const aceita = useRef<{ arquivo: File; id: string } | null>(null)
  const chave = useChaveDeEnvio()

  async function enviar(): Promise<string | null> {
    if (!arquivo) return atual
    if (aceita.current?.arquivo !== arquivo) {
      const { id } = await financeiro.enviarCotacao(chave, arquivo)
      aceita.current = { arquivo, id }
    }
    return aceita.current.id
  }

  return { escolher: definirArquivo, enviar }
}

export function CampoDeCotacao({
  atual = null,
  aoEscolher,
  erros,
}: {
  /** O nome da que o pedido já tem. */
  atual?: string | null
  aoEscolher: (arquivo: File | null) => void
  erros?: string[]
}) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{atual ? 'Nova cotação' : 'Cotação'} (PDF ou imagem, opcional)</label>
      <input
        id={id}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp"
        aria-describedby={atual ? `${id}-atual` : undefined}
        onChange={(evento) => aoEscolher(evento.target.files?.[0] ?? null)}
      />
      {atual && (
        <p id={`${id}-atual`} className="ajuda">
          Cotação atual: {atual}. Se você não escolher outra, ela é mantida.
        </p>
      )}
      {erros?.map((erro) => (
        <p key={erro} className="erro-de-campo">
          {erro}
        </p>
      ))}
    </div>
  )
}
