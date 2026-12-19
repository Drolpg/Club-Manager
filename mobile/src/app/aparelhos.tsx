import { ScrollView, StyleSheet } from 'react-native'

import { ListaDeAparelhos } from '@/aparelhos/ListaDeAparelhos'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { TEXTOS } from '@/textos'
import { Tela } from '@/ui'

// "Meus aparelhos" (RF-151), sobre as abas, para todo usuário ativo.
export default function MeusAparelhos() {
  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.aparelhos.meus} testID="aparelhos-voltar" semHistorico="/mais" />
      <ScrollView contentContainerStyle={estilos.conteudo}>
        <ListaDeAparelhos dono="proprios" />
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 16 } })
