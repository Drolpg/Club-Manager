import { useRef, useState } from 'react'
import { Botao } from './ui'

/** Um código ou endereço para copiar. Só diz que copiou se copiou; se não der, deixa o texto selecionado. */
export function CampoParaCopiar({
  rotulo,
  valor,
  botao,
  copiado,
}: {
  rotulo: string
  valor: string
  botao: string
  /** O que dizer quando a cópia dá certo. */
  copiado: string
}) {
  const campo = useRef<HTMLInputElement>(null)
  const [aviso, definirAviso] = useState('')

  async function copiar() {
    definirAviso('')
    try {
      // Fora de HTTPS, o navegador não oferece a área de transferência.
      await navigator.clipboard.writeText(valor)
      definirAviso(copiado)
    } catch {
      campo.current?.focus()
      campo.current?.select()
      definirAviso('Não foi possível copiar. O texto está selecionado: copie-o à mão.')
    }
  }

  return (
    <div className="grupo-opcoes">
      <input
        ref={campo}
        readOnly
        aria-label={rotulo}
        value={valor}
        onFocus={(evento) => evento.target.select()}
      />
      <Botao type="button" onClick={() => void copiar()}>
        {botao}
      </Botao>
      {aviso && <span role="status">{aviso}</span>}
    </div>
  )
}
