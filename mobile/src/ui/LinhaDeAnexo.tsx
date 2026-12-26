import Ionicons from '@expo/vector-icons/Ionicons'
import { StyleSheet, useWindowDimensions, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'

import { Botao } from './Botao'
import { Texto } from './Texto'

// Acima disto, "Abrir" espremeria o nome do arquivo: desce para baixo dele (RNF-21).
const FONTE_GRANDE = 1.3

interface Props {
  nome: string
  /** O que o leitor de tela diz do botão "Abrir". */
  rotulo: string
  aoAbrir: () => void
  abrindo: boolean
  erro?: string | null
  testID: string
}

// Um arquivo num cartão: o ícone, o nome e "Abrir". Sem rede não há o que baixar.
export function LinhaDeAnexo({ nome, rotulo, aoAbrir, abrindo, erro, testID }: Props) {
  const { tema } = useMarca()
  const { fontScale } = useWindowDimensions()
  const conectado = useConectado()
  return (
    <>
      <View style={estilos.linha}>
        <View
          style={[estilos.icone, { backgroundColor: tema.cartaoSutil }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Ionicons name="receipt-outline" size={20} color={tema.textoDestaque} />
        </View>
        <View style={fontScale > FONTE_GRANDE ? estilos.empilhado : estilos.lado}>
          <View style={estilos.nome}>
            <Texto>{nome}</Texto>
            <Texto variante="suave">{TEXTOS.anexo}</Texto>
          </View>
          <Botao
            rotulo={rotulo}
            visivel={TEXTOS.abrir}
            variante="link"
            aoTocar={aoAbrir}
            desabilitado={!conectado || abrindo}
            testID={testID}
          />
        </View>
      </View>
      {abrindo && <Texto variante="suave">{TEXTOS.abrindoArquivo}</Texto>}
      {erro ? <Texto variante="erro">{erro}</Texto> : null}
    </>
  )
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icone: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  lado: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  empilhado: { flex: 1 },
  nome: { flexGrow: 1, flexShrink: 1 },
})
