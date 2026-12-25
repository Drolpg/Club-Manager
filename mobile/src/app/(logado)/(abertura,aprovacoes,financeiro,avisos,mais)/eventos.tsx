import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useNavegarNoFoco } from '@/envio/useNavegarNoFoco'
import { useAcoesGeraisEventos, usePodeProporEvento, useVeEventos } from '@/eventos/acoesGerais'
import { AgendaDoMes } from '@/eventos/AgendaDoMes'
import { SEM_FILTROS_EVENTOS } from '@/eventos/consultas'
import { TodosOsEventos } from '@/eventos/TodosOsEventos'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { TEXTOS } from '@/textos'
import { Botao, Opcoes, Tela } from '@/ui'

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
  const navegarNoFoco = useNavegarNoFoco()

  // A tela sai da pilha da aba em que está; sem isso, ficaria nela, vazia, para quem voltasse à aba.
  useEffect(() => {
    if (!semAcesso) return
    navegarNoFoco(() => {
      router.dismissAll()
      router.dismissTo('/')
    })
  }, [semAcesso, navegarNoFoco])

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.eventosTitulo} testID="eventos-voltar" semHistorico="/" />
      <View style={estilos.topo}>
        {podePropor && (
          <Botao
            rotulo={TEXTOS.proporEvento}
            aoTocar={() => router.push('/evento/novo')}
            testID="eventos-propor"
          />
        )}
        <Opcoes opcoes={OPCOES} escolhida={opcao} aoEscolher={definirOpcao} prefixo="eventos" />
      </View>
      {opcao === 'calendario' ? (
        <AgendaDoMes />
      ) : (
        <TodosOsEventos filtros={filtros} aoFiltrar={definirFiltros} />
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({ topo: { paddingHorizontal: 16, gap: 10 } })
