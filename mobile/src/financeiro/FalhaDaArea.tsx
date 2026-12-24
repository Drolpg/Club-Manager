import { StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

// Erro de uma lista sem nada carregado: o texto do código e "Tentar de novo", bloqueado sem rede (RF-171).
export function FalhaDaArea({ erro, aoTentar }: { erro: unknown; aoTentar: () => void }) {
  const conectado = useConectado()
  return (
    <View style={estilos.conteudo}>
      <Texto variante="erro">{mensagemDoErro(erro)}</Texto>
      <Botao
        rotulo={TEXTOS.tentarDeNovo}
        variante="secundario"
        aoTocar={aoTentar}
        desabilitado={!conectado}
      />
    </View>
  )
}

const estilos = StyleSheet.create({ conteudo: { gap: 12 } })
