import { useIsFocused } from 'expo-router'
import { useEffect, useRef } from 'react'
import { AccessibilityInfo } from 'react-native'

import { TEXTOS } from '@/textos'

import { ListaVazia } from './EstadosDaLista'
import { Texto } from './Texto'

interface Props {
  /** O texto que a API procurou; vazio, a lista está inteira. */
  busca: string
  /** Quantos itens já chegaram; sem resposta ainda, undefined. */
  quantos: number | undefined
  temMais?: boolean
}

// O que a busca achou, à vista e no leitor de tela: quem digita não vê a lista mudar embaixo do campo. Fica
// montado também sem busca, para dizer quando a lista volta a ser inteira. Com a pessoa em outra tela, espera
// ela voltar e diz só o que mudou.
export function ResultadoDaBusca({ busca, quantos, temMais = false }: Props) {
  const emFoco = useIsFocused()
  const buscou = useRef(false)
  const dita = useRef<string | null>(null)
  const vazia = quantos === 0
  const mensagem =
    busca === '' || quantos === undefined
      ? null
      : vazia
        ? TEXTOS.nadaEncontradoPara(busca)
        : TEXTOS.resultadosDaBusca(quantos, temMais, busca)
  const inteira = busca === '' && quantos !== undefined

  useEffect(() => {
    if (!emFoco) return
    if (mensagem !== null) {
      if (dita.current === mensagem) return
      dita.current = mensagem
      buscou.current = true
      AccessibilityInfo.announceForAccessibility(mensagem)
      return
    }
    dita.current = null
    if (inteira && buscou.current) {
      buscou.current = false
      AccessibilityInfo.announceForAccessibility(TEXTOS.buscaLimpa)
    }
  }, [emFoco, mensagem, inteira])

  if (mensagem === null) return null
  if (vazia) return <ListaVazia texto={mensagem} orientacao={TEXTOS.orientacoes.outraBusca} />
  return <Texto variante="suave">{mensagem}</Texto>
}
