import { Pressable, StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { ALVO_MINIMO, Texto } from '@/ui'

import { useReagir } from './comandos'
import type { Comunicado } from './consultas'
import { REACOES, textoDaReacao } from './rotulos'

// As reações: com `reagir` em `acoes`, um botão por tipo, e o toque envia o tipo qualquer que seja o estado,
// porque reagir, trocar ou retirar é decisão da API (RNF-16). Sem `reagir`, só as contagens como texto.
export function ReacoesDoComunicado({ comunicado }: { comunicado: Comunicado }) {
  const { tema } = useMarca()
  const conectado = useConectado()
  const reagir = useReagir(comunicado.id, comunicado.reacoes.minha)
  const podeReagir = comunicado.acoes.includes('reagir')

  return (
    <View style={estilos.reacoes}>
      <View style={estilos.linha}>
        {REACOES.map((tipo) => {
          const rotulo = TEXTOS.reacaoComContagem(textoDaReacao(tipo), comunicado.reacoes.contagem[tipo] ?? 0)
          if (!podeReagir) {
            return (
              <Texto key={tipo} testID={`comunicado-reacao-texto-${tipo}`}>
                {rotulo}
              </Texto>
            )
          }
          const marcada = comunicado.reacoes.minha === tipo
          const bloqueada = !conectado || reagir.isPending
          return (
            <Pressable
              key={tipo}
              accessibilityRole="button"
              accessibilityLabel={rotulo}
              accessibilityState={{ selected: marcada, disabled: bloqueada }}
              disabled={bloqueada}
              onPress={() => reagir.mutate(tipo)}
              style={[
                estilos.botao,
                {
                  borderColor: marcada ? tema.marcaAcento : tema.bordaCampo,
                  borderWidth: marcada ? 3 : 1,
                  opacity: bloqueada ? 0.5 : 1,
                },
              ]}
              testID={`comunicado-reacao-${tipo}`}
            >
              <Texto variante={marcada ? 'forte' : 'texto'}>{rotulo}</Texto>
            </Pressable>
          )
        })}
      </View>
      {reagir.isError && <Texto variante="erro">{mensagemDoErro(reagir.error)}</Texto>}
    </View>
  )
}

const estilos = StyleSheet.create({
  reacoes: { gap: 8 },
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  botao: {
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
