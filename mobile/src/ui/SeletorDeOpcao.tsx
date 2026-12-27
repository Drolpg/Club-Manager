import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { Keyboard, Pressable, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'

import { RAIO_DO_CONTROLE } from './Botao'
import { ALTURA_DO_CAMPO, Campo } from './Campo'
import { ItemDeEscolha } from './ItemDeEscolha'
import { correspondeBusca } from './normalizarBusca'
import { OpcoesEmPartes } from './OpcoesEmPartes'
import { Texto } from './Texto'
import { VoltarFecha } from './VoltarFecha'

interface Props {
  rotulo: string
  opcoes: { valor: string; nome: string; observacao?: string; testID?: string }[]
  valor: string
  aoEscolher: (valor: string) => void
  /** O que aparece enquanto nada foi escolhido. */
  semEscolha?: string
  /** Ativa campo de busca local sobre a lista já carregada quando aberta. */
  pesquisavel?: boolean
  rotuloDaBusca?: string
  textoVazio?: string
  testIDBusca?: string
  /** O rótulo já está à vista como título; o leitor de tela continua a ouvi-lo no campo. */
  semRotulo?: boolean
  /** Muda só a borda: os textos ficam com quem mostra o campo. */
  comErro?: boolean
  testID?: string
}

/** Escolha única recolhida: mostra o que está selecionado e só abre a lista quando tocada. */
export function SeletorDeOpcao({
  rotulo,
  opcoes,
  valor,
  aoEscolher,
  semEscolha = TEXTOS.permissoes.escolha,
  pesquisavel = false,
  rotuloDaBusca = TEXTOS.buscarPessoa,
  textoVazio = TEXTOS.nenhumaPessoaEncontrada,
  testIDBusca,
  semRotulo = false,
  comErro = false,
  testID,
}: Props) {
  const { tema } = useMarca()
  const [aberto, definirAberto] = useState(false)
  const [busca, definirBusca] = useState('')
  const atual = opcoes.find((opcao) => opcao.valor === valor)
  const escolhida = atual ? [atual.nome, atual.observacao].filter(Boolean).join(', ') : semEscolha
  const visiveis = pesquisavel ? opcoes.filter((opcao) => correspondeBusca(opcao.nome, busca)) : opcoes

  function mostrar(aberta: boolean) {
    // A lista cresce no meio do formulário: com outro campo em foco, o Android rolaria a tela até ele.
    if (aberta) Keyboard.dismiss()
    definirBusca('')
    definirAberto(aberta)
  }

  return (
    <View style={estilos.seletor}>
      {!semRotulo && <Texto variante="forte">{rotulo}</Texto>}
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${rotulo}, ${escolhida}`}
        accessibilityState={{ expanded: aberto }}
        onPress={() => mostrar(!aberto)}
        style={[
          estilos.botao,
          { borderColor: comErro ? tema.erro : tema.bordaCampo, backgroundColor: tema.superficie },
        ]}
      >
        <Texto style={estilos.escolhida}>{escolhida}</Texto>
        <Ionicons name={aberto ? 'chevron-up' : 'chevron-down'} size={18} color={tema.textoSuave} />
      </Pressable>
      {aberto && (
        <>
          <VoltarFecha aoVoltar={() => mostrar(false)} />
          {pesquisavel && (
            <Campo
              rotulo={rotuloDaBusca}
              autoCapitalize="none"
              valor={busca}
              aoMudar={definirBusca}
              testID={testIDBusca}
            />
          )}
          <OpcoesEmPartes
            key={busca}
            opcoes={visiveis}
            escolhida={(opcao) => opcao.valor === valor}
            desenhar={(opcao) => (
              <ItemDeEscolha
                key={opcao.valor}
                rotulo={opcao.nome}
                observacao={opcao.observacao}
                escolhido={opcao.valor === valor}
                aoEscolher={() => {
                  aoEscolher(opcao.valor)
                  mostrar(false)
                }}
                testID={opcao.testID}
              />
            )}
          />
          {pesquisavel && visiveis.length === 0 && busca.trim().length > 0 && (
            <Texto variante="suave">{textoVazio}</Texto>
          )}
        </>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  seletor: { gap: 6 },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: ALTURA_DO_CAMPO,
    borderWidth: 1,
    borderRadius: RAIO_DO_CONTROLE,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  escolhida: { flexShrink: 1 },
})
