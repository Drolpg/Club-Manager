import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { useAtalhos } from '@/inicio/useAtalhos'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { CartaoDePermissao } from '@/notificacoes/CartaoDePermissao'
import { useSessao } from '@/sessao/ProvedorDeSessao'
import { usePainel } from '@/painel/consultas'
import { Painel } from '@/painel/Painel'
import { TEXTOS } from '@/textos'
import { Atalhos, Escudo, Tela, Texto } from '@/ui'

export default function Inicio() {
  const { nomeDoClube } = useMarca()
  const { usuario } = useSessao()
  const painel = usePainel()
  const atalhos = useAtalhos()
  return (
    <Tela>
      <ScrollView
        testID="inicio-rolagem"
        contentContainerStyle={estilos.conteudo}
        refreshControl={<RefreshControl refreshing={painel.atualizando} onRefresh={painel.atualizar} />}
      >
        <View testID="inicio-cabecalho" style={estilos.cabecalho}>
          <Escudo tamanho={48} />
          <View testID="inicio-cabecalho-textos" style={estilos.textos}>
            <Texto variante="suave">{nomeDoClube}</Texto>
            {usuario && <Texto variante="titulo">{TEXTOS.saudacao(usuario.nome)}</Texto>}
          </View>
        </View>
        <CartaoDePermissao />
        <Painel consulta={painel} atalhos={<Atalhos itens={atalhos} />} />
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { padding: 24, gap: 16, alignItems: 'center' },
  cabecalho: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12 },
  textos: { flexShrink: 1 },
})
