import { ScrollView, StyleSheet } from 'react-native'

import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { FormularioDoPedido } from '@/relatorios/FormularioDoPedido'
import { TEXTOS } from '@/textos'
import { Tela } from '@/ui'

// "Relatórios" (RF-168, RF-105), sobre as abas, para todo usuário ativo.
export default function Relatorios() {
  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.relatorios.titulo} testID="relatorios-voltar" semHistorico="/mais" />
      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        <FormularioDoPedido />
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 24 } })
