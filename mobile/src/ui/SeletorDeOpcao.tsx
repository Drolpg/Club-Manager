import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'

import { RAIO_DO_CONTROLE } from './Botao'
import { ALTURA_DO_CAMPO, Campo } from './Campo'
import { ItemDeEscolha } from './ItemDeEscolha'
import { correspondeBusca } from './normalizarBusca'
import { Texto } from './Texto'

interface Props {
  rotulo: string
  opcoes: { valor: string; nome: string }[]
  valor: string
  aoEscolher: (valor: string) => void
  /** O que aparece enquanto nada foi escolhido. */
  semEscolha?: string
  /** Ativa campo de busca local sobre a lista já carregada quando aberta. */
  pesquisavel?: boolean
  rotuloDaBusca?: string
  textoVazio?: string
  testIDBusca?: string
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
}: Props) {
  const { tema } = useMarca()
  const [aberto, definirAberto] = useState(false)
  const [busca, definirBusca] = useState('')
  const escolhida = opcoes.find((opcao) => opcao.valor === valor)?.nome ?? semEscolha
  const visiveis = pesquisavel ? opcoes.filter((opcao) => correspondeBusca(opcao.nome, busca)) : opcoes

  function alternar() {
    definirBusca('')
    definirAberto((atual) => !atual)
  }

  return (
    <View style={estilos.seletor}>
      <Texto variante="forte">{rotulo}</Texto>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${rotulo}, ${escolhida}`}
        accessibilityState={{ expanded: aberto }}
        onPress={alternar}
        style={[estilos.botao, { borderColor: tema.bordaCampo, backgroundColor: tema.superficie }]}
      >
        <Texto style={estilos.escolhida}>{escolhida}</Texto>
        <Ionicons name={aberto ? 'chevron-up' : 'chevron-down'} size={18} color={tema.textoSuave} />
      </Pressable>
      {aberto && (
        <>
          {pesquisavel && (
            <Campo
              rotulo={rotuloDaBusca}
              valor={busca}
              aoMudar={definirBusca}
              testID={testIDBusca}
            />
          )}
          {visiveis.map((opcao) => (
            <ItemDeEscolha
              key={opcao.valor}
              rotulo={opcao.nome}
              escolhido={opcao.valor === valor}
              aoEscolher={() => {
                aoEscolher(opcao.valor)
                definirBusca('')
                definirAberto(false)
              }}
            />
          ))}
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
