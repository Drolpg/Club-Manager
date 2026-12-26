// O bloqueio de captura segue o foco da tela e nunca a quebra (ADR-027).
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { useState } from 'react'
import { Pressable, Text } from 'react-native'

import { capturaFalsa, capturasBloqueadas } from '@/test/protecaoFalsa'

import { useBloqueioDeCaptura } from './captura'

function Protegido({ ativo }: { ativo: boolean }) {
  useBloqueioDeCaptura('minha-chave', ativo)
  return <Text>protegido</Text>
}

function Inicio() {
  const [ativo, definirAtivo] = useState(true)
  const [montado, definirMontado] = useState(true)
  return (
    <>
      {montado && <Protegido ativo={ativo} />}
      <Pressable onPress={() => definirAtivo((atual) => !atual)}>
        <Text>alternar</Text>
      </Pressable>
      <Pressable onPress={() => definirMontado(false)}>
        <Text>desmontar</Text>
      </Pressable>
    </>
  )
}

const abrir = () => renderRouter({ index: Inicio, outra: () => <Text>outra</Text> })
const bloqueadas = () => [...capturasBloqueadas]

afterEach(() => {
  jest.restoreAllMocks()
})

describe('useBloqueioDeCaptura', () => {
  it('bloqueia com a chave da tela em foco', async () => {
    await abrir()
    expect(bloqueadas()).toEqual(['minha-chave'])
  })

  it('libera quando a tela perde o foco, mesmo montada, e volta a bloquear no retorno', async () => {
    await abrir()
    await act(async () => router.push('/outra' as never))
    expect(bloqueadas()).toEqual([])

    await act(async () => router.back())
    expect(bloqueadas()).toEqual(['minha-chave'])
  })

  it('libera quando deixa de estar ativo e volta a bloquear quando fica ativo de novo', async () => {
    await abrir()
    await fireEvent.press(screen.getByText('alternar'))
    expect(bloqueadas()).toEqual([])

    await fireEvent.press(screen.getByText('alternar'))
    expect(bloqueadas()).toEqual(['minha-chave'])
  })

  it('libera ao desmontar', async () => {
    await abrir()
    expect(bloqueadas()).toEqual(['minha-chave'])
    await fireEvent.press(screen.getByText('desmontar'))
    expect(bloqueadas()).toEqual([])
  })

  it('absorve a falha do módulo nativo sem quebrar a tela', async () => {
    const falha = new Error('falha nativa')
    const bloquear = jest.spyOn(capturaFalsa, 'preventScreenCaptureAsync').mockRejectedValue(falha)
    const liberar = jest.spyOn(capturaFalsa, 'allowScreenCaptureAsync').mockRejectedValue(falha)

    await abrir()
    await fireEvent.press(screen.getByText('alternar'))

    expect(bloquear).toHaveBeenCalledWith('minha-chave')
    expect(liberar).toHaveBeenCalledWith('minha-chave')
    expect(screen.getByText('protegido')).toBeOnTheScreen()
  })
})
