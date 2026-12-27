import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { BaseDoEstilo } from '@/sessao/armazenamento'
import { TEXTOS } from '@/textos'
import { Botao, Quadro, Texto } from '@/ui'

import { useMarca } from './ProvedorDeMarca'

/**
 * Diz, uma vez, que o estilo em uso foi desativado (RF-191). O fundo só passa a ser a escolha guardada quando
 * o aviso aparece: quem estava na entrada também o vê, e uma reativação antes disso não custa a escolha.
 */
export function AvisoDeEstiloDesativado() {
  const { estiloDesativado, escolherTema } = useMarca()
  const [aviso, definirAviso] = useState<BaseDoEstilo | null>(null)
  const fechar = useCallback(() => definirAviso(null), [])

  useEffect(() => {
    if (!estiloDesativado) return
    definirAviso(estiloDesativado)
    // Sem gravar, o aviso só volta na próxima abertura.
    escolherTema(estiloDesativado).catch(() => undefined)
  }, [estiloDesativado, escolherTema])

  if (!aviso) return null
  const { desativadoTitulo, desativado } = TEXTOS.estilos
  const texto = desativado(TEXTOS.temas[aviso])
  return (
    <Quadro testID="estilo-desativado" aoFechar={fechar}>
      {(primeiro) => (
        <>
          <View
            ref={primeiro}
            accessible
            accessibilityLabel={`${desativadoTitulo}. ${texto}`}
            style={estilos.texto}
          >
            <Texto variante="subtitulo">{desativadoTitulo}</Texto>
            <Texto>{texto}</Texto>
          </View>
          <Botao rotulo={TEXTOS.entendi} aoTocar={fechar} testID="estilo-desativado-fechar" />
        </>
      )}
    </Quadro>
  )
}

const estilos = StyleSheet.create({ texto: { gap: 8, padding: 7 } })
