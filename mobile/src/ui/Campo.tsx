import Ionicons from '@expo/vector-icons/Ionicons'
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react'
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES } from '@/marca/tema'
import { TEXTOS } from '@/textos'

import { ALVO_MINIMO, RAIO_DO_CONTROLE } from './Botao'
import { Dica } from './Dica'
import { ComInformacao, type Explicacao } from './IconeDeInformacao'
import { Texto } from './Texto'

// Um campo é mais alto que o alvo mínimo, para o texto digitado respirar; o alvo do olho é o comum.
export const ALTURA_DO_CAMPO = 50

interface Props
  extends Pick<
    TextInputProps,
    | 'autoCapitalize'
    | 'autoComplete'
    | 'textContentType'
    | 'keyboardType'
    | 'importantForAutofill'
    | 'maxLength'
    | 'multiline'
    | 'onBlur'
    | 'onChange'
    | 'onFocus'
    | 'placeholder'
    | 'returnKeyType'
  > {
  ref?: Ref<ComponentRef<typeof TextInput>>
  rotulo: string
  valor: string
  aoMudar: (valor: string) => void
  segredo?: boolean
  /** Com ele, um botão dentro da caixa apaga o texto. */
  aoLimpar?: () => void
  /** O que o campo pede, dito antes do erro. */
  dica?: string
  /** O que o leitor de tela diz do campo, quando é mais do que a dica à vista. */
  dicaFalada?: string
  /** O que o campo quer dizer, atrás do ícone ao lado do rótulo. */
  informacao?: Explicacao
  erros?: string[]
  testID?: string
  /** Fica na mesma linha da caixa de texto, em qualquer tamanho de fonte. */
  aoLado?: ReactNode
  /** Um botão dentro da caixa, no fim dela. */
  acao?: ReactNode
}

export function Campo(props: Props) {
  const { rotulo, valor, aoMudar, segredo = false, erros = [], testID, dica, ...outras } = props
  const { aoLado, aoLimpar, acao, dicaFalada = dica, informacao, ...resto } = outras
  // Quem escolhe o teclado pede um dado, e não uma frase: ele chega como foi digitado.
  const maiuscula = resto.autoCapitalize ?? (resto.keyboardType ? 'none' : 'sentences')
  const { tema } = useMarca()
  const [visivel, definirVisivel] = useState(false)
  const comErro = erros.length > 0
  const caixa = (
    <View
      style={[
        estilos.linha,
        { borderColor: comErro ? tema.erro : tema.bordaCampo, backgroundColor: tema.superficie },
      ]}
    >
      <TextInput
        {...resto}
        testID={testID}
        accessibilityLabel={rotulo}
        accessibilityHint={dicaFalada}
        value={valor}
        onChangeText={aoMudar}
        secureTextEntry={segredo && !visivel}
        autoCapitalize={segredo ? 'none' : maiuscula}
        autoCorrect={false}
        placeholderTextColor={tema.textoSuave}
        style={[estilos.entrada, { color: tema.texto }]}
      />
      {segredo && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visivel ? TEXTOS.ocultarSenha : TEXTOS.mostrarSenha}
          onPress={() => definirVisivel((atual) => !atual)}
          style={estilos.alternar}
        >
          <Ionicons name={visivel ? 'eye-off-outline' : 'eye-outline'} size={20} color={tema.textoSuave} />
        </Pressable>
      )}
      {aoLimpar && valor !== '' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={TEXTOS.limparBusca}
          onPress={aoLimpar}
          style={estilos.alternar}
        >
          <Ionicons name="close-outline" size={20} color={tema.textoSuave} />
        </Pressable>
      )}
      {acao}
    </View>
  )
  return (
    <View style={estilos.grupo}>
      <ComInformacao informacao={informacao}>
        <Texto variante="forte">{rotulo}</Texto>
      </ComInformacao>
      {aoLado ? (
        <View style={estilos.comLado}>
          <View style={estilos.caixa}>{caixa}</View>
          {aoLado}
        </View>
      ) : (
        caixa
      )}
      {dica && <Dica texto={dica} />}
      {erros.map((erro) => (
        <Texto key={erro} variante="erro">
          {erro}
        </Texto>
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({
  grupo: { gap: 6 },
  comLado: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  caixa: { flex: 1 },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RAIO_DO_CONTROLE,
    minHeight: ALTURA_DO_CAMPO,
  },
  entrada: {
    flex: 1,
    minHeight: ALTURA_DO_CAMPO,
    paddingHorizontal: 14,
    fontFamily: FONTES.texto,
    fontSize: 16,
  },
  alternar: { minHeight: ALVO_MINIMO, minWidth: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
})
