// Fronteira de expo-screen-capture: no Android, FLAG_SECURE impede a captura e esconde a miniatura nos apps
// recentes (ADR-027, RNF-17).
import { useFocusEffect } from 'expo-router'
import * as ScreenCapture from 'expo-screen-capture'
import { useCallback } from 'react'

const ignorar = () => undefined

// Pelo foco, não pela montagem: uma tela empilhada por baixo continua montada e não pode segurar o bloqueio.
// Ir para o segundo plano não tira o foco, então a miniatura sai protegida.
export function useBloqueioDeCaptura(chave: string, ativo = true): void {
  useFocusEffect(
    useCallback(() => {
      if (!ativo) return
      // Uma falha do módulo nativo não pode quebrar a tela.
      void ScreenCapture.preventScreenCaptureAsync(chave).catch(ignorar)
      return () => {
        void ScreenCapture.allowScreenCaptureAsync(chave).catch(ignorar)
      }
    }, [chave, ativo]),
  )
}
