import { useRef } from 'react'
import { Pressable, type GestureResponderEvent, type PressableProps } from 'react-native'

// O dedo treme um pouco num toque; mais que isto é um deslize.
const FOLGA = 16

interface Props extends Omit<PressableProps, 'onPress' | 'onPressIn'> {
  aoTocar?: () => void
}

// O botão de uma linha ou cartão que abre. O do sistema aceita o toque enquanto o dedo não sai dele: numa
// linha da largura da tela, deslizar de lado abria o item. Aqui, só vale o toque que termina perto de onde
// começou. A ativação pelo leitor de tela não tem posição e vale sempre.
export function Tocavel({ aoTocar, ...resto }: Props) {
  const inicio = useRef<{ x: number; y: number } | null>(null)

  function terminar(evento?: GestureResponderEvent) {
    const { pageX, pageY } = evento?.nativeEvent ?? {}
    const de = inicio.current
    inicio.current = null
    if (de && pageX !== undefined && pageY !== undefined) {
      if (Math.max(Math.abs(pageX - de.x), Math.abs(pageY - de.y)) > FOLGA) return
    }
    aoTocar?.()
  }

  return (
    <Pressable
      {...resto}
      onPressIn={(evento?: GestureResponderEvent) => {
        const { pageX, pageY } = evento?.nativeEvent ?? {}
        inicio.current = pageX === undefined || pageY === undefined ? null : { x: pageX, y: pageY }
      }}
      onPress={terminar}
    />
  )
}
