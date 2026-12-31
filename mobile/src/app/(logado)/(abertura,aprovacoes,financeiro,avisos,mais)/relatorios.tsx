import { useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet } from 'react-native'

import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { AtalhosDosRelatorios } from '@/relatorios/AtalhosDosRelatorios'
import { CHAVE_DOS_PEDIDOS, usePedidos } from '@/relatorios/consultas'
import { FormularioDoPedido } from '@/relatorios/FormularioDoPedido'
import { MeusRelatorios } from '@/relatorios/MeusRelatorios'
import { PedidoDoAviso } from '@/relatorios/PedidoDoAviso'
import { TEXTOS } from '@/textos'
import { Tela } from '@/ui'

// "Relatórios" (RF-168, RF-105), para todo usuário ativo. Aberta por um aviso, mostra primeiro
// o pedido dele. O parâmetro é entrada externa: só serve para consultar o pedido.
export default function Relatorios() {
  const { pedido } = useLocalSearchParams<{ pedido?: string }>()
  const lista = usePedidos()
  const cliente = useQueryClient()
  // O indicador só acompanha o gesto: não pisca a cada consulta automática.
  const [puxando, definirPuxando] = useState(false)

  async function atualizar() {
    definirPuxando(true)
    await cliente.refetchQueries({ queryKey: CHAVE_DOS_PEDIDOS })
    definirPuxando(false)
  }

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.relatorios.titulo} testID="relatorios-voltar" semHistorico="/mais" />
      <ScrollView
        testID="relatorios-rolagem"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={puxando} onRefresh={() => void atualizar()} />}
      >
        {pedido && <PedidoDoAviso key={pedido} id={pedido} />}
        <AtalhosDosRelatorios />
        <FormularioDoPedido />
        <MeusRelatorios lista={lista} />
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
