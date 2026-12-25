import { useIsFocused } from 'expo-router'
import { useEffect, useRef, type ComponentRef, type RefObject } from 'react'
import { Keyboard, type ScrollView } from 'react-native'

import { Botao, Cartao, Confirmacao } from '@/ui'

interface Acao {
  rotulo: string
  aoTocar: () => void
}

interface Props {
  texto: string
  /** A rolagem do formulário, que tem a confirmação no alto. */
  rolagem: RefObject<ComponentRef<typeof ScrollView> | null>
  /** O caminho até o que foi criado. */
  ver?: Acao
  /** Tira a confirmação e volta ao formulário vazio. */
  outra?: Acao
}

// A confirmação de um formulário que fica na tela. O botão de enviar está no fim dele, e ela, no alto: a tela
// sobe até ela, senão a pessoa vê só o formulário vazio, acha que não foi e envia de novo.
export function EnvioConfirmado({ texto, rolagem, ver, outra }: Props) {
  const emFoco = useIsFocused()
  const subiu = useRef(false)

  useEffect(() => {
    if (!emFoco || subiu.current) return
    subiu.current = true
    Keyboard.dismiss()
    rolagem.current?.scrollTo({ y: 0, animated: true })
  }, [emFoco, rolagem])

  return (
    <Cartao testID="envio-confirmado">
      <Confirmacao texto={texto} />
      {ver && <Botao rotulo={ver.rotulo} aoTocar={ver.aoTocar} testID="envio-confirmado-ver" />}
      {outra && (
        <Botao
          rotulo={outra.rotulo}
          variante="secundario"
          aoTocar={outra.aoTocar}
          testID="envio-confirmado-outra"
        />
      )}
    </Cartao>
  )
}
