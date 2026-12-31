import { Text, useWindowDimensions, type TextProps } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES, type Tema } from '@/marca/tema'

type Variante =
  | 'titulo'
  | 'saudacao'
  | 'cartao'
  | 'subtitulo'
  | 'texto'
  | 'forte'
  | 'suave'
  | 'erro'
  | 'destaque'
  | 'valor'
  | 'numero'

const ESTILOS: Record<Variante, { fonte: string; tamanho: number; cor: keyof Tema }> = {
  titulo: { fonte: FONTES.titulo, tamanho: 30, cor: 'texto' },
  saudacao: { fonte: FONTES.titulo, tamanho: 19, cor: 'texto' },
  cartao: { fonte: FONTES.titulo, tamanho: 18, cor: 'texto' },
  subtitulo: { fonte: FONTES.titulo, tamanho: 16, cor: 'texto' },
  texto: { fonte: FONTES.texto, tamanho: 14, cor: 'texto' },
  forte: { fonte: FONTES.textoForte, tamanho: 14, cor: 'texto' },
  suave: { fonte: FONTES.texto, tamanho: 13, cor: 'textoSuave' },
  erro: { fonte: FONTES.textoForte, tamanho: 14, cor: 'erro' },
  destaque: { fonte: FONTES.titulo, tamanho: 20, cor: 'textoDestaque' },
  valor: { fonte: FONTES.valor, tamanho: 40, cor: 'texto' },
  numero: { fonte: FONTES.titulo, tamanho: 16, cor: 'texto' },
}

const FONTE_GRANDE = 1.3
const TITULO_COM_FONTE_GRANDE = 24
// Em tamanho de título, a Outfit parece espaçada demais: as letras ficam 1,5% mais juntas.
const APERTO = -0.015

type Props = TextProps & { variante?: Variante }

// O texto acompanha o tamanho de fonte escolhido no sistema (RNF-21): nada de allowFontScaling desligado. O
// erro é um alerta numa região viva: no Android, é ela que faz o leitor de tela falar quando ele aparece.
export function Texto({ variante = 'texto', ...resto }: Props) {
  if (variante === 'titulo') return <Titulo {...resto} />
  return <Desenho variante={variante} tamanho={ESTILOS[variante].tamanho} {...resto} />
}

// Em 360 dp com a letra a 200%, 30 partiria "Notificações" no meio: o título cresce a partir de uma base
// menor.
function Titulo(props: TextProps) {
  const { fontScale } = useWindowDimensions()
  const tamanho = fontScale > FONTE_GRANDE ? TITULO_COM_FONTE_GRANDE : ESTILOS.titulo.tamanho
  return <Desenho variante="titulo" tamanho={tamanho} {...props} />
}

type PropsDoDesenho = TextProps & { variante: Variante; tamanho: number }

// O " · " fica preso ao que vem antes dele: a linha quebra depois do ponto, nunca antes.
function semPontoOrfao(conteudo: TextProps['children']): TextProps['children'] {
  return typeof conteudo === 'string' ? conteudo.replaceAll(' · ', '\u00a0· ') : conteudo
}

function Desenho({ variante, tamanho, style, children, ...resto }: PropsDoDesenho) {
  const { tema } = useMarca()
  const { fonte, cor } = ESTILOS[variante]
  const daOutfit = fonte === FONTES.titulo || fonte === FONTES.valor
  return (
    <Text
      accessibilityRole={variante === 'erro' ? 'alert' : undefined}
      accessibilityLiveRegion={variante === 'erro' ? 'polite' : undefined}
      {...resto}
      style={[
        { fontFamily: fonte, fontSize: tamanho, color: tema[cor] },
        daOutfit && { letterSpacing: tamanho * APERTO },
        style,
      ]}
    >
      {semPontoOrfao(children)}
    </Text>
  )
}
