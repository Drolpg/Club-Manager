import { StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

// Confirmação simples na própria tela, para o que não se desfaz na API (desativar, encerrar e criar em lote).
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
  return (
    <View style={estilos.confirmacao}>
      <Texto>{aviso}</Texto>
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
