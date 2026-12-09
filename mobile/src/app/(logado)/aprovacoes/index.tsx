import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { useFila } from '@/aprovacoes/consultas'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { ALVO_MINIMO, Tela, Texto } from '@/ui'

type Opcao = 'pendencias' | 'todas'

const OPCOES: readonly { valor: Opcao; rotulo: string }[] = [
  { valor: 'pendencias', rotulo: TEXTOS.opcaoPendencias },
  { valor: 'todas', rotulo: TEXTOS.opcaoTodas },
]

export default function Aprovacoes() {
  const { tema } = useMarca()
  const [opcao, definirOpcao] = useState<Opcao>('pendencias')
  return (
    <Tela>
      <View style={estilos.topo}>
        <Texto variante="titulo" accessibilityRole="header">
          {TEXTOS.aprovacoesTitulo}
        </Texto>
        <View style={estilos.opcoes} accessibilityRole="tablist">
          {OPCOES.map((item) => {
            const escolhida = item.valor === opcao
            return (
              <Pressable
                key={item.valor}
                accessibilityRole="tab"
                accessibilityLabel={item.rotulo}
                accessibilityState={{ selected: escolhida }}
                onPress={() => definirOpcao(item.valor)}
                style={[
                  estilos.opcao,
                  { borderBottomColor: escolhida ? tema.marcaPrimaria : 'transparent' },
                ]}
                testID={`aprovacoes-opcao-${item.valor}`}
              >
                <Texto variante={escolhida ? 'forte' : 'suave'}>{item.rotulo}</Texto>
              </Pressable>
            )
          })}
        </View>
      </View>
      {opcao === 'pendencias' ? <Pendencias /> : null}
    </Tela>
  )
}

function Pendencias() {
  const fila = useFila()
  if (fila.isError) {
    return (
      <View style={estilos.conteudo}>
        <Texto variante="erro">{mensagemDoErro(fila.error)}</Texto>
      </View>
    )
  }
  return null
}

const estilos = StyleSheet.create({
  topo: { paddingHorizontal: 24, paddingTop: 16, gap: 12 },
  opcoes: { flexDirection: 'row', gap: 16 },
  opcao: {
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    justifyContent: 'center',
    borderBottomWidth: 2,
  },
  conteudo: { padding: 24, gap: 12 },
})
