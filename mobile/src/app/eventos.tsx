import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { useAcoesGeraisEventos, usePodeProporEvento, useVeEventos } from '@/eventos/acoesGerais'
import { AgendaDoMes } from '@/eventos/AgendaDoMes'
import { TodosOsEventos } from '@/eventos/TodosOsEventos'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Botao, Tela, Texto } from '@/ui'

type Opcao = 'calendario' | 'todos'

const OPCOES: readonly { valor: Opcao; rotulo: string }[] = [
  { valor: 'calendario', rotulo: TEXTOS.opcaoCalendario },
  { valor: 'todos', rotulo: TEXTOS.opcaoTodosOsEventos },
]

// A área de eventos (RF-166), sobre as abas. A área e o botão de propor seguem só as ações gerais da API
// (ADR-026): se a API deixa de dar acesso, a área fecha e volta ao "Início".
export default function AreaDeEventos() {
  const { tema } = useMarca()
  const acoes = useAcoesGeraisEventos()
  const podePropor = usePodeProporEvento()
  const veEventos = useVeEventos()
  const [opcao, definirOpcao] = useState<Opcao>('calendario')
  const semAcesso = acoes.data !== undefined && !veEventos

  useEffect(() => {
    if (semAcesso) router.dismissTo('/')
  }, [semAcesso])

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
        <View style={estilos.opcoes} accessibilityRole="tablist" testID="eventos-opcoes">
          {OPCOES.map((item) => {
            const escolhida = item.valor === opcao
            return (
              <Pressable
                key={item.valor}
                accessibilityRole="tab"
                accessibilityLabel={item.rotulo}
                accessibilityState={{ selected: escolhida }}
                onPress={() => definirOpcao(item.valor)}
                style={[estilos.opcao, { borderBottomColor: escolhida ? tema.marcaPrimaria : 'transparent' }]}
                testID={`eventos-opcao-${item.valor}`}
              >
                <Texto variante={escolhida ? 'forte' : 'suave'}>{item.rotulo}</Texto>
              </Pressable>
            )
          })}
        </View>
      </View>
      {opcao === 'calendario' ? <AgendaDoMes /> : <TodosOsEventos />}
    </Tela>
  )
}

const estilos = StyleSheet.create({
  topo: { paddingHorizontal: 24, paddingTop: 8, gap: 12 },
  // As opções quebram de linha a 360 dp com a fonte do sistema aumentada, sem truncar (RNF-21).
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  opcao: { minHeight: 48, minWidth: ALVO_MINIMO, justifyContent: 'center', borderBottomWidth: 2 },
})
