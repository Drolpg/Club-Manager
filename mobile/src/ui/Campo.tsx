import { useState } from 'react'
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES } from '@/marca/tema'
import { TEXTOS } from '@/textos'

import { ALVO_MINIMO } from './Botao'
import { Texto } from './Texto'

interface Props
  extends Pick<
    TextInputProps,
    | 'autoComplete'
    | 'textContentType'
    | 'keyboardType'
    | 'importantForAutofill'
    | 'maxLength'
    | 'multiline'
    | 'placeholder'
  > {
  rotulo: string
  valor: string
  aoMudar: (valor: string) => void
  segredo?: boolean
  erros?: string[]
  testID?: string
}

export function Campo({ rotulo, valor, aoMudar, segredo = false, erros = [], testID, ...resto }: Props) {
  const { tema } = useMarca()
  const [visivel, definirVisivel] = useState(false)
  const comErro = erros.length > 0
  return (
    <View style={estilos.grupo}>
      <Texto variante="forte">{rotulo}</Texto>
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
          value={valor}
          onChangeText={aoMudar}
          secureTextEntry={segredo && !visivel}
          autoCapitalize="none"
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
            <Texto variante="suave">{visivel ? '◉' : '◎'}</Texto>
          </Pressable>
        )}
      </View>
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
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    minHeight: ALVO_MINIMO,
  },
  entrada: { flex: 1, minHeight: ALVO_MINIMO, paddingHorizontal: 12, fontFamily: FONTES.texto, fontSize: 16 },
  alternar: { minHeight: ALVO_MINIMO, minWidth: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
})
