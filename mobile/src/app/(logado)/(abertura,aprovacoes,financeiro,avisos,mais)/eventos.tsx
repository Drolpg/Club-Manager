import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useSairDaArea } from '@/envio/useSairDaArea'
import { useAcoesGeraisEventos, usePodeProporEvento, useVeEventos } from '@/eventos/acoesGerais'
import { AgendaDoMes } from '@/eventos/AgendaDoMes'
import { SEM_FILTROS_EVENTOS } from '@/eventos/consultas'
import { TodosOsEventos } from '@/eventos/TodosOsEventos'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { TEXTOS } from '@/textos'
import { Botao, Opcoes, Tela, Texto, useLetraGrande } from '@/ui'

type Opcao = 'calendario' | 'todos'

const OPCOES: readonly { valor: Opcao; rotulo: string }[] = [
  { valor: 'calendario', rotulo: TEXTOS.opcaoCalendario },
  { valor: 'todos', rotulo: TEXTOS.opcaoTodosOsEventos },
]

// A área de eventos (RF-166). A área e o botão de propor seguem só as ações gerais da API
// (ADR-026): se a API deixa de dar acesso, a área fecha e volta ao "Início".
export default function AreaDeEventos() {
  const acoes = useAcoesGeraisEventos()
  const podePropor = usePodeProporEvento()
  const veEventos = useVeEventos()
  const [opcao, definirOpcao] = useState<Opcao>('calendario')
  // Fica na tela, e não na lista, para continuar valendo depois de passar pelo calendário.
  const [filtros, definirFiltros] = useState(SEM_FILTROS_EVENTOS)
  const semAcesso = acoes.data !== undefined && !veEventos
  useSairDaArea(semAcesso)

  // Com a letra grande, o título, o botão e as opções tomariam um terço da tela: rolam com a lista. "Voltar"
  // não.
  const rola = useLetraGrande()
  const controles = (
    <View style={[estilos.topo, !rola && estilos.fixo]}>
      {podePropor && (
        <Botao
          rotulo={TEXTOS.proporEvento}
          aoTocar={() => router.push('/evento/novo')}
          testID="eventos-propor"
        />
      )}
      <Opcoes opcoes={OPCOES} escolhida={opcao} aoEscolher={definirOpcao} prefixo="eventos" />
    </View>
  )
  const altoQueRola = rola && (
    <>
      <Texto variante="titulo" accessibilityRole="header">
        {TEXTOS.eventosTitulo}
      </Texto>
      {controles}
    </>
  )

  return (
    <Tela>
      <TopoComVoltar
        titulo={rola ? undefined : TEXTOS.eventosTitulo}
        testID="eventos-voltar"
        semHistorico="/"
      />
      {!rola && controles}
      {opcao === 'calendario' ? (
        <AgendaDoMes>{altoQueRola}</AgendaDoMes>
      ) : (
        <TodosOsEventos filtros={filtros} aoFiltrar={definirFiltros}>
          {altoQueRola}
        </TodosOsEventos>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({ topo: { gap: 10 }, fixo: { paddingHorizontal: 16 } })
