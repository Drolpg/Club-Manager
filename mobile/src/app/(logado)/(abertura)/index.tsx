import { RefreshControl, ScrollView, StyleSheet } from 'react-native'

import { Cabecalho } from '@/inicio/Cabecalho'
import { useAtalhos } from '@/inicio/useAtalhos'
import { CartaoDePermissao } from '@/notificacoes/CartaoDePermissao'
import { usePainel } from '@/painel/consultas'
import { Painel } from '@/painel/Painel'
import { Atalhos, Tela } from '@/ui'
import { CartaoDaVersaoNova } from '@/versao/CartaoDaVersaoNova'

export default function Inicio() {
  const painel = usePainel()
  const atalhos = useAtalhos()
  return (
    <Tela>
      <ScrollView
        testID="inicio-rolagem"
        contentContainerStyle={estilos.conteudo}
        refreshControl={<RefreshControl refreshing={painel.atualizando} onRefresh={painel.atualizar} />}
      >
        <Cabecalho />
        <CartaoDePermissao />
        <CartaoDaVersaoNova />
        <Painel consulta={painel} atalhos={<Atalhos itens={atalhos} />} />
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 24, gap: 14, alignItems: 'center' },
})
