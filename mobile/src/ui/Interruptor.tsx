import { StyleSheet, Switch, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { ALVO_MINIMO } from './Botao'

const BOLINHA = 20
const FOLGA = 3

interface Props {
  /** O nome lido; o texto à vista fica com quem mostra a chave. */
  rotulo: string
  /** O texto de ajuda à vista, para o leitor de tela falar junto. */
  dica?: string
  ligado: boolean
  aoMudar: (ligado: boolean) => void
  desabilitado?: boolean
  testID: string
}

// A chave de ligar e desligar. A do Android tem a bolinha maior que o trilho: a sobra cai sobre o cartão, e
// nenhuma cor aparece nos dois com qualquer cor de clube. Por isso o desenho é este, com a bolinha dentro do
// trilho, e a do sistema fica por cima, transparente, com o toque e a leitura. Desligado, o trilho é o contorno
// dos campos; ligado, a cor do clube. A API garante 3:1 do trilho com o cartão e com a bolinha (RNF-21).
export function Interruptor(props: Props) {
  const { rotulo, dica, ligado, aoMudar, desabilitado = false, testID } = props
  const { tema } = useMarca()
  return (
    <View style={estilos.chave}>
      <View
        testID={`${testID}-trilho`}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          estilos.trilho,
          ligado ? estilos.ligado : estilos.desligado,
          { backgroundColor: ligado ? tema.marcaPrimaria : tema.bordaCampo },
          desabilitado && estilos.desabilitado,
        ]}
      >
        <View
          testID={`${testID}-bolinha`}
          style={[estilos.bolinha, { backgroundColor: ligado ? tema.textoSobrePrimaria : tema.texto }]}
        />
      </View>
      <Switch
        testID={testID}
        accessible
        accessibilityRole="switch"
        accessibilityLabel={rotulo}
        accessibilityHint={dica}
        accessibilityState={{ checked: ligado, disabled: desabilitado }}
        value={ligado}
        onValueChange={aoMudar}
        disabled={desabilitado}
        // Transparente na cor, e não na opacidade: com opacidade zero, o leitor de tela pularia a chave.
        trackColor={{ true: 'transparent', false: 'transparent' }}
        thumbColor="transparent"
        style={estilos.alvo}
      />
    </View>
  )
}

const estilos = StyleSheet.create({
  chave: { minWidth: ALVO_MINIMO, minHeight: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
  trilho: { width: 46, height: BOLINHA + 2 * FOLGA, padding: FOLGA, borderRadius: BOLINHA / 2 + FOLGA },
  ligado: { alignItems: 'flex-end' },
  desligado: { alignItems: 'flex-start' },
  desabilitado: { opacity: 0.5 },
  bolinha: { width: BOLINHA, height: BOLINHA, borderRadius: BOLINHA / 2 },
  alvo: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    minWidth: ALVO_MINIMO,
    minHeight: ALVO_MINIMO,
  },
})
