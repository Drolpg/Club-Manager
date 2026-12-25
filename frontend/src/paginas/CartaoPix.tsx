import type { CobrancaDetalhe } from '../api/financeiro'
import { CampoParaCopiar } from '../CampoParaCopiar'
import { Cartao } from '../ui'
import { QrCodePix } from './QrCodePix'

/** Como pagar a cobrança por Pix: a chave, o QR Code e o código para copiar. */
export function CartaoPix({ detalhe }: { detalhe: CobrancaDetalhe }) {
  return (
    <Cartao aria-label="Pagamento via Pix" titulo="Pix">
      <p>
        Chave {detalhe.pix_chave} — {detalhe.pix_nome_recebedor} ({detalhe.pix_cidade})
      </p>
      <div className="quadro-do-pix">
        <QrCodePix svg={detalhe.qrcode_svg} />
      </div>
      <CampoParaCopiar
        rotulo="Pix copia e cola"
        valor={detalhe.pix_copia_e_cola}
        botao="Copiar código Pix"
        copiado="Código Pix copiado."
      />
      <p className="ajuda">Depois de pagar, registre o pagamento com o comprovante.</p>
    </Cartao>
  )
}
