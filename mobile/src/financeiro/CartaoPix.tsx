import { useState } from 'react'
import { View } from 'react-native'

import { copiarSensivel } from '@/arquivos/areaDeTransferencia'
import { TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

import type { DetalheDaCobranca } from './consultas'
import { QrCodePix } from './QrCodePix'

export function CartaoPix({ detalhe }: { detalhe: DetalheDaCobranca }) {
  const [copiado, definirCopiado] = useState(false)

  async function copiar() {
    await copiarSensivel(detalhe.pix_copia_e_cola)
    definirCopiado(true)
  }

  return (
    <View testID="cartao-pix">
      <Secao titulo={TEXTOS.secaoPix}>
        <Texto>
          {TEXTOS.chavePixResumo(detalhe.pix_chave, detalhe.pix_nome_recebedor, detalhe.pix_cidade)}
        </Texto>
        <QrCodePix svg={detalhe.qrcode_svg} />
        <Texto variante="forte">{TEXTOS.pixCopiaECola}</Texto>
        <Texto selectable testID="pix-copia-e-cola">
          {detalhe.pix_copia_e_cola}
        </Texto>
        <Botao
          rotulo={TEXTOS.copiarCodigoPix}
          variante="secundario"
          aoTocar={() => void copiar()}
          testID="copiar-codigo-pix"
        />
        {copiado && <Texto variante="forte">{TEXTOS.codigoPixCopiado}</Texto>}
        <Texto>{TEXTOS.registreDepoisDoPix}</Texto>
      </Secao>
    </View>
  )
}
