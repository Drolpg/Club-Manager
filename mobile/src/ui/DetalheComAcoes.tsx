import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import { Keyboard, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { Botao } from './Botao'

// Acima disto, dois botões não cabem lado a lado, e a barra tomaria a tela (RNF-21).
const FONTE_GRANDE = 1.3
// Com mais linhas que isto, a barra cobriria boa parte do que se lê antes de decidir.
const LINHAS_DA_BARRA_FIXA = 3

export interface AcaoDaBarra {
  acao: string
  rotulo: string
  variante?: 'principal' | 'secundario' | 'perigo'
  aoTocar: () => void
  desabilitado?: boolean
  testID: string
}

/** Os botões de dois em dois, na ordem recebida; o principal toma uma linha só para ele. */
export function acoesEmLinhas(acoes: readonly AcaoDaBarra[]): AcaoDaBarra[][] {
  const linhas: AcaoDaBarra[][] = []
  let cabeMaisUma = false
  for (const acao of acoes) {
    const sozinha = acao.variante === 'principal'
    if (cabeMaisUma && !sozinha) {
      linhas.at(-1)?.push(acao)
      cabeMaisUma = false
    } else {
      linhas.push([acao])
      cabeMaisUma = !sozinha
    }
  }
  return linhas
}

interface Props {
  testID: string
  atualizando: boolean
  aoAtualizar: () => void
  destaque: ReactNode
  /** O formulário da ação escolhida, ou o aviso que entra no lugar dele. */
  formulario?: ReactNode
  /** Muda a cada formulário que chega, e a tela rola até ele; null, sem formulário. */
  chaveDoFormulario?: string | null
  /** O que está no lugar do formulário é só um aviso: a barra continua à mão. */
  soAviso?: boolean
  linhas?: readonly (readonly AcaoDaBarra[])[]
  testIDDaBarra?: string
  /** O que a barra diz além dos botões. */
  notaDaBarra?: ReactNode
  children?: ReactNode
}

// O corpo de uma tela de detalhe: o destaque, o formulário aberto, os cartões e a barra de ações, presa
// embaixo. Com formulário aberto ela cobriria os campos e o teclado, e com a letra grande tomaria a tela:
// nesses casos, desce para o fim do conteúdo.
export function DetalheComAcoes(props: Props) {
  const { testID, atualizando, aoAtualizar, destaque, formulario, chaveDoFormulario = null } = props
  const { soAviso = false, linhas = [], testIDDaBarra, notaDaBarra, children } = props
  const { tema } = useMarca()
  const { fontScale } = useWindowDimensions()
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null)
  // Só a chegada do formulário rola a tela: depois, a altura muda enquanto a pessoa digita ou gira o aparelho.
  const falta = useRef(false)
  useLayoutEffect(() => {
    falta.current = chaveDoFormulario !== null
  }, [chaveDoFormulario])

  // Um campo fora do formulário de ação, como o de um comentário, também precisa do espaço da barra.
  const digitando = useTecladoAberto()
  const emColuna = fontScale > FONTE_GRANDE
  const livre = chaveDoFormulario === null || soAviso
  const fixa = livre && !digitando && !emColuna && linhas.length <= LINHAS_DA_BARRA_FIXA
  const barra = (linhas.length > 0 || Boolean(notaDaBarra)) && (
    <View
      testID={testIDDaBarra}
      style={[
        estilos.barra,
        fixa && [estilos.fixa, { backgroundColor: tema.cartaoFundo, borderTopColor: tema.cartaoBorda }],
      ]}
    >
      {linhas.map((linha) => (
        <View
          key={linha.map(({ acao }) => acao).join()}
          testID="linha-de-acoes"
          style={emColuna ? estilos.coluna : estilos.linha}
        >
          {linha.map(({ acao, rotulo, variante = 'secundario', aoTocar, desabilitado, testID: id }) => (
            <View key={acao} style={!emColuna && estilos.parte}>
              <Botao
                rotulo={rotulo}
                variante={variante}
                aoTocar={aoTocar}
                desabilitado={desabilitado}
                testID={id}
              />
            </View>
          ))}
        </View>
      ))}
      {notaDaBarra}
    </View>
  )
  return (
    <>
      <ScrollView
        ref={rolagem}
        testID={testID}
        style={estilos.rolagem}
        contentContainerStyle={estilos.conteudo}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={aoAtualizar} />}
      >
        {destaque}
        {chaveDoFormulario !== null && (
          <View
            key={chaveDoFormulario}
            onLayout={({ nativeEvent }) => {
              if (!falta.current) return
              falta.current = false
              rolagem.current?.scrollTo({ y: nativeEvent.layout.y, animated: true })
            }}
          >
            {formulario}
          </View>
        )}
        {children}
        {!fixa && barra}
      </ScrollView>
      {fixa && barra}
    </>
  )
}

function useTecladoAberto() {
  const [aberto, definirAberto] = useState(false)
  useEffect(() => {
    const avisos = [
      Keyboard.addListener('keyboardDidShow', () => definirAberto(true)),
      Keyboard.addListener('keyboardDidHide', () => definirAberto(false)),
    ]
    return () => avisos.forEach((aviso) => aviso.remove())
  }, [])
  return aberto
}

const estilos = StyleSheet.create({
  rolagem: { flex: 1 },
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
  barra: { gap: 8 },
  fixa: { borderTopWidth: 1, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 18 },
  linha: { flexDirection: 'row', gap: 8 },
  coluna: { flexDirection: 'column', gap: 8 },
  parte: { flex: 1 },
})
