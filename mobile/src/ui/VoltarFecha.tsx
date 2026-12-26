import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef } from 'react'
import { BackHandler } from 'react-native'

// Enquanto está na tela, o botão voltar do Android só chama `aoVoltar`. Com outra tela por cima, não vale: o
// voltar é daquela.
export function VoltarFecha({ aoVoltar }: { aoVoltar: () => void }) {
  const atual = useRef(aoVoltar)
  useEffect(() => {
    atual.current = aoVoltar
  }, [aoVoltar])
  useFocusEffect(
    useCallback(() => {
      const aviso = BackHandler.addEventListener('hardwareBackPress', () => {
        atual.current()
        return true
      })
      return () => aviso.remove()
    }, []),
  )
  return null
}
