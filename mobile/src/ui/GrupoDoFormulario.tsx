import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { ComInformacao, type Explicacao } from './IconeDeInformacao'
import { Secao } from './Secao'
import { Texto } from './Texto'

interface Props {
  titulo: string
  /** O que o título quer dizer, atrás do ícone ao lado dele. */
  informacao?: Explicacao
  /** Um cartão com título; sem isto, o formulário já está dentro de um. */
  emCartao?: boolean
  testID?: string
  children: ReactNode
}

// Uma parte de um formulário: o título e o que se preenche nela.
export function GrupoDoFormulario({ titulo, informacao, emCartao = false, testID, children }: Props) {
  if (emCartao) {
    return (
      <View testID={testID}>
        <Secao titulo={titulo} informacao={informacao} testID={testID && `${testID}-cartao`}>
          {children}
        </Secao>
      </View>
    )
  }
  return (
    <View testID={testID} style={estilos.grupo}>
      <ComInformacao informacao={informacao}>
        <Texto variante="forte">{titulo}</Texto>
      </ComInformacao>
      {children}
    </View>
  )
}

const estilos = StyleSheet.create({ grupo: { gap: 8 } })
