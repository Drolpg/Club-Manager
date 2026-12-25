import { useIsFocused } from 'expo-router'
import { useEffect, useLayoutEffect, useRef, type ComponentRef, type ReactNode } from 'react'
import { RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { AcaoNaoVale } from './AcaoNaoVale'
import { Botao } from './Botao'
import { Confirmacao } from './Confirmacao'
import { FalhaDaLista } from './EstadosDaLista'
import { useTecladoAberto } from './useTecladoAberto'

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
  /** A atualização que não deu certo: os dados na tela podem estar velhos. */
  falha?: string | null
  destaque: ReactNode
  /** O que a última ação fez. A tela sobe até ele, porque o botão de confirmar pode estar longe do alto. */
  aviso?: string | null
  testIDDoAviso?: string
  /** O formulário da ação escolhida. */
  formulario?: ReactNode
  /** Muda a cada formulário que chega, e a tela rola até ele; null, sem formulário. */
  chaveDoFormulario?: string | null
  /** A API deixou de oferecer a ação aberta: este texto fica no lugar do formulário, e a barra, à mão. */
  naoValeMais?: string | null
  linhas?: readonly (readonly AcaoDaBarra[])[]
  testIDDaBarra?: string
  /** O que a barra diz além dos botões. */
  notaDaBarra?: ReactNode
  children?: ReactNode
}

const NAO_VALE_MAIS = 'nao-vale-mais'

// O corpo de uma tela de detalhe: o destaque, o formulário aberto, os cartões e a barra de ações, presa
// embaixo. Com formulário aberto ela cobriria os campos e o teclado, e com a letra grande tomaria a tela:
// nesses casos, desce para o fim do conteúdo.
export function DetalheComAcoes(props: Props) {
  const { testID, atualizando, aoAtualizar, falha = null, destaque, formulario } = props
  const { aviso = null, testIDDoAviso, naoValeMais = null } = props
  const { linhas = [], testIDDaBarra, notaDaBarra, children } = props
  const chave = naoValeMais === null ? (props.chaveDoFormulario ?? null) : NAO_VALE_MAIS
  const { tema } = useMarca()
  const { fontScale } = useWindowDimensions()
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null)
  // Só a chegada do formulário rola a tela: depois, a altura muda quando a pessoa digita ou gira o aparelho.
  const falta = useRef(false)
  useLayoutEffect(() => {
    falta.current = chave !== null
  }, [chave])

  const emFoco = useIsFocused()
  const mostrado = useRef<string | null>(null)
  useEffect(() => {
    if (aviso === null) mostrado.current = null
    if (aviso === null || !emFoco || mostrado.current === aviso) return
    mostrado.current = aviso
    rolagem.current?.scrollTo({ y: 0, animated: true })
  }, [aviso, emFoco])

  // Um campo fora do formulário de ação, como o de um comentário, também precisa do espaço da barra.
  const digitando = useTecladoAberto()
  const emColuna = fontScale > FONTE_GRANDE
  const livre = chave === null || naoValeMais !== null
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
        // Com o teclado aberto, o primeiro toque no botão do formulário já vale.
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={aoAtualizar} />}
      >
        {falha !== null && <FalhaDaLista mensagem={falha} aoTentar={aoAtualizar} />}
        {destaque}
        {aviso !== null && <Confirmacao texto={aviso} testID={testIDDoAviso} />}
        {chave !== null && (
          <View
            key={chave}
            onLayout={({ nativeEvent }) => {
              if (!falta.current) return
              falta.current = false
              rolagem.current?.scrollTo({ y: nativeEvent.layout.y, animated: true })
            }}
          >
            {naoValeMais === null ? formulario : <AcaoNaoVale texto={naoValeMais} />}
          </View>
        )}
        {children}
        {!fixa && barra}
      </ScrollView>
      {fixa && barra}
    </>
  )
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
