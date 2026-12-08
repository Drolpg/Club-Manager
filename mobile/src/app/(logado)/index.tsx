import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { CartaoDePermissao } from '@/notificacoes/CartaoDePermissao'
import { useSessao } from '@/sessao/ProvedorDeSessao'
import { TEXTOS } from '@/textos'
import { Escudo, Tela, Texto } from '@/ui'

export default function Inicio() {
  const { nomeDoClube } = useMarca()
  const { usuario } = useSessao()
  return (
    <Tela>
      <View style={estilos.conteudo}>
        <Escudo tamanho={96} />
        <Texto variante="destaque">{nomeDoClube}</Texto>
        {usuario && <Texto variante="titulo">{TEXTOS.saudacao(usuario.nome)}</Texto>}
        <CartaoDePermissao />
      </View>
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 16, alignItems: 'center' } })
