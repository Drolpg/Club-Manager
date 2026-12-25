import { useRef, useState } from 'react'
import type { CobrancaDetalhe } from '../api/financeiro'
import { Botao, Cartao } from '../ui'
import { QrCodePix } from './QrCodePix'

/** Como pagar a cobrança por Pix: a chave, o QR Code e o código para copiar. */
export function CartaoPix({ detalhe }: { detalhe: CobrancaDetalhe }) {
  const campo = useRef<HTMLInputElement>(null)
  const [aviso, definirAviso] = useState('')

  async function copiar() {
    definirAviso('')
    try {
      // Fora de HTTPS, o navegador não oferece a área de transferência.
      await navigator.clipboard.writeText(detalhe.pix_copia_e_cola)
      definirAviso('Código Pix copiado.')
    } catch {
      campo.current?.focus()
      campo.current?.select()
      definirAviso('Não foi possível copiar. O código está selecionado: copie-o à mão.')
    }
  }

  return (
    <Cartao aria-label="Pagamento via Pix" titulo="Pix">
      <p>
        Chave {detalhe.pix_chave} — {detalhe.pix_nome_recebedor} ({detalhe.pix_cidade})
      </p>
      <div className="quadro-do-pix">
        <QrCodePix svg={detalhe.qrcode_svg} />
      </div>
      <div className="grupo-opcoes">
        <input
          ref={campo}
          readOnly
          aria-label="Pix copia e cola"
          value={detalhe.pix_copia_e_cola}
          onFocus={(e) => e.target.select()}
        />
        <Botao type="button" onClick={() => void copiar()}>
          Copiar código Pix
        </Botao>
        {aviso && <span role="status">{aviso}</span>}
      </div>
      <p className="ajuda">Depois de pagar, registre o pagamento com o comprovante.</p>
    </Cartao>
  )
}
