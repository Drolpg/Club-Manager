import { Text, type TextProps } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES, type Tema } from '@/marca/tema'

type Variante = 'titulo' | 'subtitulo' | 'texto' | 'forte' | 'suave' | 'erro' | 'destaque' | 'valor'

const ESTILOS: Record<Variante, { fonte: string; tamanho: number; cor: keyof Tema }> = {
  titulo: { fonte: FONTES.titulo, tamanho: 24, cor: 'texto' },
  subtitulo: { fonte: FONTES.tituloMedio, tamanho: 18, cor: 'texto' },
  texto: { fonte: FONTES.texto, tamanho: 16, cor: 'texto' },
  forte: { fonte: FONTES.textoForte, tamanho: 16, cor: 'texto' },
  suave: { fonte: FONTES.texto, tamanho: 14, cor: 'textoSuave' },
  erro: { fonte: FONTES.textoForte, tamanho: 14, cor: 'erro' },
  destaque: { fonte: FONTES.titulo, tamanho: 20, cor: 'textoDestaque' },
  valor: { fonte: FONTES.valor, tamanho: 36, cor: 'texto' },
}

// O texto acompanha o tamanho de fonte escolhido no sistema (RNF-21): nada de allowFontScaling desligado. O
// erro é um alerta numa região viva: no Android, é ela que faz o leitor de tela falar quando ele aparece.
export function Texto({ variante = 'texto', style, ...resto }: TextProps & { variante?: Variante }) {
  const { tema } = useMarca()
  const { fonte, tamanho, cor } = ESTILOS[variante]
  return (
    <Text
      accessibilityRole={variante === 'erro' ? 'alert' : undefined}
      accessibilityLiveRegion={variante === 'erro' ? 'polite' : undefined}
      {...resto}
      style={[{ fontFamily: fonte, fontSize: tamanho, color: tema[cor] }, style]}
    />
  )
}
