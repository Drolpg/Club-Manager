import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { useSombraDoCartao } from './Cartao'
import { Filete } from './Filete'
import { ComInformacao, type Explicacao } from './IconeDeInformacao'
import { Luz } from './Luz'
import { Texto } from './Texto'

// O cartão do número principal da tela. As cores vêm prontas da API, com o contraste garantido no pior ponto
// da luz (RNF-21): aqui nada é calculado.
export function Destaque({
  topo,
  rotulo,
  informacao,
  valor,
  centrado = false,
  children,
  testID,
}: {
  /** O que vem antes do rótulo e do valor. */
  topo?: ReactNode
  rotulo?: string
  /** O que o número quer dizer, atrás do ícone ao lado do rótulo. */
  informacao?: Explicacao
  valor?: string
  /** O número maior e no meio, para a tela em que ele é o assunto. */
  centrado?: boolean
  children?: ReactNode
  testID?: string
}) {
  const { tema } = useMarca()
  const boxShadow = useSombraDoCartao()
  return (
    <View
      testID={testID}
      style={[
        estilos.caixa,
        centrado && estilos.caixaCentrada,
        { backgroundColor: tema.destaqueFundo, borderColor: tema.destaqueBorda, boxShadow },
      ]}
    >
      <Luz
        testID={testID && `${testID}-luz`}
        fundo={tema.destaqueFundo}
        focos={[{ cor: tema.destaqueLuz, cx: 0, cy: 0, rx: 360, ry: 220, alcance: 0.72 }]}
      />
      <Filete cor={tema.destaqueFilete} testID={testID && `${testID}-filete`} />
      {topo}
      {rotulo !== undefined && (
        <ComInformacao informacao={informacao} cor="destaqueTextoSuave">
          <Texto
            variante="suave"
            style={[{ color: tema.destaqueTextoSuave }, centrado && estilos.centrado]}
          >
            {rotulo}
          </Texto>
        </ComInformacao>
      )}
      {valor !== undefined && (
        // Um número nunca quebra a linha: encolhe.
        <Texto
          variante="valor"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[{ color: tema.destaqueTexto }, centrado && [estilos.centrado, estilos.valorCentrado]]}
        >
          {valor}
        </Texto>
      )}
      {children}
    </View>
  )
}

const estilos = StyleSheet.create({
  caixa: { alignSelf: 'stretch', overflow: 'hidden', borderWidth: 1, borderRadius: 22, padding: 20 },
  caixaCentrada: { paddingVertical: 26, paddingHorizontal: 20 },
  centrado: { textAlign: 'center' },
  valorCentrado: { fontSize: 54, letterSpacing: -0.81 },
})
