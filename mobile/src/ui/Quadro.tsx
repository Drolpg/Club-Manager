import { useIsFocused } from 'expo-router'
import { useEffect, useRef, type ReactNode, type Ref, type RefObject } from 'react'
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type HostInstance,
} from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { useSombraDoCartao } from './Cartao'

// O quadro some aos poucos: antes disso, o leitor de tela ainda está nele e perderia o foco pedido.
const FIM_DO_QUADRO = 350

function focar(elemento: HostInstance | null) {
  if (elemento) AccessibilityInfo.sendAccessibilityEvent(elemento, 'focus')
}

/** Ao fechar o quadro, o leitor de tela volta ao que o abriu. */
export function useFocoDeVolta(aberto: boolean, origem: RefObject<HostInstance | null>) {
  const jaAbriu = useRef(false)
  useEffect(() => {
    if (aberto) {
      jaAbriu.current = true
      return
    }
    if (!jaAbriu.current) return
    const espera = setTimeout(() => focar(origem.current), FIM_DO_QUADRO)
    return () => clearTimeout(espera)
  }, [aberto, origem])
}

interface Props {
  /** Começo dos testIDs: "x-quadro", "x-fundo", "x-cartao" e "x-fora". */
  testID: string
  aoFechar: () => void
  /** Um toque fora do cartão também fecha. */
  fechaPorFora?: boolean
  /** Recebe a referência do elemento que o leitor de tela lê ao abrir. */
  children: (primeiro: Ref<HostInstance>) => ReactNode
}

/** Um cartão por cima da tela, que rola quando não cabe. O Voltar do Android fecha só ele. */
export function Quadro({ testID, aoFechar, fechaPorFora = false, children }: Props) {
  const { tema } = useMarca()
  const boxShadow = useSombraDoCartao()
  const primeiro = useRef<HostInstance>(null)
  const emFoco = useIsFocused()

  // Um aviso tocado abre outra tela: o quadro não pode ficar por cima dela.
  useEffect(() => {
    if (!emFoco) aoFechar()
  }, [emFoco, aoFechar])

  return (
    <Modal
      transparent
      animationType="fade"
      onRequestClose={aoFechar}
      onShow={() => focar(primeiro.current)}
      testID={`${testID}-quadro`}
    >
      <View
        style={[estilos.fundo, !fechaPorFora && estilos.margem]}
        testID={`${testID}-fundo`}
        accessibilityViewIsModal
      >
        <ScrollView
          contentContainerStyle={[estilos.rolagem, fechaPorFora && estilos.margem]}
          keyboardShouldPersistTaps="handled"
        >
          {fechaPorFora && (
            // Quem usa o leitor de tela fecha pelo botão ou pelo Voltar.
            <Pressable
              testID={`${testID}-fora`}
              onPress={aoFechar}
              accessible={false}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={StyleSheet.absoluteFill}
            />
          )}
          <View
            testID={`${testID}-cartao`}
            style={[
              estilos.cartao,
              { backgroundColor: tema.cartaoFundo, borderColor: tema.cartaoBorda, boxShadow },
            ]}
          >
            {children(primeiro)}
          </View>
        </ScrollView>
      </View>
    </Modal>
  )
}

const estilos = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  // Em 360 dp, o que sobra dentro das margens é exatamente sete alvos mínimos, os dias da semana.
  margem: { padding: 12 },
  rolagem: { flexGrow: 1, justifyContent: 'center' },
  cartao: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    padding: 13,
    gap: 8,
    borderWidth: 1,
    borderRadius: 22,
  },
})
