import Ionicons from '@expo/vector-icons/Ionicons'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react'
import {
  AccessibilityInfo,
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputChangeEvent,
} from 'react-native'

import type { LimiteDaData } from '@/formatos/calendario'
import { aplicarMascara, periodoInvertido, situacaoDoTexto, type TipoDeMascara } from '@/formatos/mascara'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'

import { ALVO_MINIMO } from './Botao'
import { Calendario } from './Calendario'
import { Campo } from './Campo'

const textos = TEXTOS.calendario

// O quadro some aos poucos: antes disso, o leitor de tela ainda está nele e perderia o foco pedido.
const FIM_DO_QUADRO = 350

interface PropsComuns {
  rotulo: string
  /** O texto com a máscara, como a pessoa o vê. A tela o converte para a API. */
  valor: string
  aoMudar: (valor: string) => void
  /** O que o campo pede, além do formato. */
  dica?: string
  erros?: string[]
  testID: string
}

function useMascara(tipo: TipoDeMascara, { valor, aoMudar, erros = [] }: PropsComuns) {
  const entrada = useRef<ComponentRef<typeof TextInput>>(null)
  const cursorDoSistema = useRef<number | undefined>(undefined)
  const [cursor, definirCursor] = useState<{ em: number } | null>(null)
  const [digitando, definirDigitando] = useState(false)
  const [recusado, definirRecusado] = useState(false)
  const { formato, incompleto, invalido } = textos.mascaras[tipo]

  // O texto com a barra nova chega ao campo nesta mesma atualização; sem isto, corrigir no meio jogaria o
  // cursor para outro ponto. Um objeto novo a cada mudança: o mesmo lugar também precisa ser pedido de novo.
  useLayoutEffect(() => {
    if (cursor) entrada.current?.setSelection?.(cursor.em, cursor.em)
  }, [cursor])

  const situacao = situacaoDoTexto(tipo, valor)
  const avisos = [
    recusado && textos.naoEntendido(formato),
    situacao === 'invalido' && invalido,
    situacao === 'incompleto' && !digitando && incompleto,
  ].filter((aviso) => aviso !== false)

  return {
    entrada,
    /** O aviso do app só aparece enquanto a API não disse nada: a palavra dela é a que vale. */
    erros: erros.length > 0 ? erros : avisos.slice(0, 1),
    aoEscolher: (novo: string) => {
      definirRecusado(false)
      aoMudar(novo)
    },
    propsDoCampo: {
      ref: entrada,
      keyboardType: 'number-pad' as const,
      placeholder: formato,
      onFocus: () => definirDigitando(true),
      onBlur: () => definirDigitando(false),
      // Chega antes do texto, e no Android traz o cursor.
      onChange: ({ nativeEvent }: TextInputChangeEvent) => {
        cursorDoSistema.current = (
          nativeEvent as { selection?: { start: number } } | undefined
        )?.selection?.start
      },
      aoMudar: (novo: string) => {
        const mudanca = aplicarMascara(tipo, valor, novo, cursorDoSistema.current)
        cursorDoSistema.current = undefined
        definirCursor({ em: mudanca.cursor })
        definirRecusado(mudanca.recusado === true)
        if (mudanca.texto !== valor) aoMudar(mudanca.texto)
      },
    },
  }
}

const dicaFalada = (tipo: TipoDeMascara, dica: string | undefined) =>
  [dica, textos.dicaDoFormato(textos.mascaras[tipo].formato)].filter(Boolean).join(' ')

export interface PropsDoCampoDeData extends PropsComuns {
  tipo?: 'dia' | 'mes'
  /** Desativa no calendário os dias que a API recusaria. Digitar continua livre: quem decide é ela. */
  limite?: LimiteDaData
  /** O calendário ganha "Limpar". */
  opcional?: boolean
}

/** Um dia ou um mês: digitado com a máscara ou escolhido no calendário. */
export function CampoDeData(props: PropsDoCampoDeData) {
  const { rotulo, valor, dica, testID, tipo = 'dia', limite, opcional = false } = props
  const { tema } = useMarca()
  const { entrada, erros, aoEscolher, propsDoCampo } = useMascara(tipo, props)
  const [aberto, definirAberto] = useState(false)
  const jaAbriu = useRef(false)
  const fechar = useCallback(() => definirAberto(false), [])

  useEffect(() => {
    if (aberto) {
      jaAbriu.current = true
      return
    }
    if (!jaAbriu.current) return
    const espera = setTimeout(() => {
      if (entrada.current) AccessibilityInfo.sendAccessibilityEvent(entrada.current, 'focus')
    }, FIM_DO_QUADRO)
    return () => clearTimeout(espera)
  }, [aberto, entrada])

  return (
    <>
      <Campo
        {...propsDoCampo}
        rotulo={rotulo}
        valor={valor}
        dica={dica}
        dicaFalada={dicaFalada(tipo, dica)}
        erros={erros}
        testID={testID}
        acao={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={textos.abrir(rotulo)}
            onPress={() => {
              // Com o campo em foco, o teclado ficaria aberto por trás do quadro.
              Keyboard.dismiss()
              definirAberto(true)
            }}
            style={estilos.botao}
            testID={`${testID}-calendario`}
          >
            <Ionicons name="calendar-outline" size={20} color={tema.texto} />
          </Pressable>
        }
      />
      {aberto && (
        <Calendario
          titulo={rotulo}
          tipo={tipo}
          valor={valor}
          aoEscolher={aoEscolher}
          aoFechar={fechar}
          limite={limite}
          opcional={opcional}
          testID={testID}
        />
      )}
    </>
  )
}

/** Uma hora, só com a máscara. */
export function CampoDeHora(props: PropsComuns) {
  const { rotulo, valor, dica, testID } = props
  const { erros, propsDoCampo } = useMascara('hora', props)
  return (
    <Campo
      {...propsDoCampo}
      rotulo={rotulo}
      valor={valor}
      dica={dica}
      dicaFalada={dicaFalada('hora', dica)}
      erros={erros}
      testID={testID}
    />
  )
}

type PontaDoPeriodo = Omit<PropsDoCampoDeData, 'tipo'>

/** O começo e o fim de um período. O fim antes do começo é avisado na hora; quem recusa é a API. */
export function CamposDoPeriodo({
  tipo = 'dia',
  de,
  ate,
}: {
  tipo?: 'dia' | 'mes'
  de: PontaDoPeriodo
  ate: PontaDoPeriodo
}) {
  const invertido = periodoInvertido(tipo, de.valor, ate.valor)
  const semErros = !ate.erros?.length
  return (
    <>
      <CampoDeData tipo={tipo} {...de} />
      <CampoDeData
        tipo={tipo}
        {...ate}
        erros={invertido && semErros ? [textos.periodoInvertido] : ate.erros}
      />
    </>
  )
}

const estilos = StyleSheet.create({
  botao: { minHeight: ALVO_MINIMO, minWidth: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
})
