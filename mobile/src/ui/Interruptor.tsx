import { StyleSheet, Switch } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { ALVO_MINIMO } from './Botao'

interface Props {
  /** O nome lido; o texto à vista fica com quem mostra a chave. */
  rotulo: string
  ligado: boolean
  aoMudar: (ligado: boolean) => void
  desabilitado?: boolean
  testID?: string
}

// A chave de ligar e desligar. As cores são sempre as do tema: sem elas, o Android usa um cinza translúcido
// que some no cartão escuro. Desligado, o trilho é o contorno dos campos; ligado, a cor do clube. A API
// garante 3:1 entre cada um e o cartão, com qualquer cor de clube (RNF-21).
export function Interruptor({ rotulo, ligado, aoMudar, desabilitado = false, testID }: Props) {
  const { tema } = useMarca()
  return (
    <Switch
      testID={testID}
      accessible
      accessibilityRole="switch"
      accessibilityLabel={rotulo}
      accessibilityState={{ checked: ligado, disabled: desabilitado }}
      value={ligado}
      onValueChange={aoMudar}
      disabled={desabilitado}
      trackColor={{ true: tema.marcaPrimaria, false: tema.bordaCampo }}
      thumbColor={ligado ? tema.textoSobrePrimaria : tema.cartaoFundo}
      style={estilos.alvo}
    />
  )
}

const estilos = StyleSheet.create({ alvo: { minWidth: ALVO_MINIMO, minHeight: ALVO_MINIMO } })
