import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao, Quadro, Texto } from '@/ui'

import { descartarLinkRecebido, useLinkRecebido } from './linkRecebido'

/** Com a sessão aberta, o link de acesso não age sobre ela: o token some, e a pessoa fica sabendo. */
export function AvisoDoLinkRecebido() {
  const link = useLinkRecebido()
  const [aberto, definirAberto] = useState(false)
  const fechar = useCallback(() => definirAberto(false), [])

  useEffect(() => {
    if (!link) return
    descartarLinkRecebido()
    definirAberto(true)
  }, [link])

  if (!aberto) return null
  return (
    <Quadro testID="link-recebido" aoFechar={fechar}>
      {(primeiro) => (
        <>
          <View ref={primeiro} accessible accessibilityLabel={TEXTOS.linkForaDaConta}>
            <Texto>{TEXTOS.linkForaDaConta}</Texto>
          </View>
          <Botao rotulo={TEXTOS.cancelar} aoTocar={fechar} testID="link-recebido-cancelar" />
        </>
      )}
    </Quadro>
  )
}
