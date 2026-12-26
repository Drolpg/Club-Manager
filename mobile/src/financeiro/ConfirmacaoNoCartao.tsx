import { use, useRef } from 'react'
import { AccessibilityInfo, type HostInstance, StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, mostrarInteiro, RolagemDaTela, Texto } from '@/ui'

// Confirmação simples na própria tela, para o que não se desfaz na API (desativar, encerrar e criar em lote).
// Ela abre abaixo do botão tocado e pode nascer atrás da barra de abas: ao chegar, a tela rola até ela caber,
// e o leitor de tela vai para o texto dela.
export function ConfirmacaoNoCartao({
  aviso,
  ocupado,
  aoConfirmar,
  aoFechar,
  prefixo,
  doItem,
}: {
  aviso: string
  ocupado: boolean
  aoConfirmar: () => void
  aoFechar: () => void
  prefixo: string
  /** De qual item é, onde os cartões se repetem. */
  doItem?: string
}) {
  const conectado = useConectado()
  const rolagem = use(RolagemDaTela)
  const quadro = useRef<HostInstance>(null)
  const texto = useRef<HostInstance>(null)
  const chegou = useRef(false)

  async function chegar() {
    if (chegou.current || !quadro.current) return
    chegou.current = true
    await mostrarInteiro(rolagem(), quadro.current)
    if (texto.current) AccessibilityInfo.sendAccessibilityEvent(texto.current, 'focus')
  }

  return (
    <View
      ref={quadro}
      onLayout={() => void chegar()}
      style={estilos.confirmacao}
      testID={`${prefixo}-confirmacao`}
    >
      <View ref={texto} accessible>
        <Texto>{aviso}</Texto>
      </View>
      <Botao
        rotulo={TEXTOS.confirmar}
        doItem={doItem}
        aoTocar={aoConfirmar}
        desabilitado={!conectado || ocupado}
        testID={`${prefixo}-confirmar`}
      />
      <Botao
        rotulo={TEXTOS.fechar}
        doItem={doItem}
        variante="secundario"
        aoTocar={aoFechar}
        testID={`${prefixo}-fechar`}
      />
    </View>
  )
}

const estilos = StyleSheet.create({ confirmacao: { gap: 8 } })
