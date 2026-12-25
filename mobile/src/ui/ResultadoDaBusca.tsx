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
// montado também sem busca, para dizer quando a lista volta a ser inteira.
export function ResultadoDaBusca({ busca, quantos, temMais = false }: Props) {
  const buscou = useRef(false)
  const vazia = quantos === 0
  const mensagem =
    busca === '' || quantos === undefined
      ? null
      : vazia
        ? TEXTOS.nadaEncontradoPara(busca)
        : TEXTOS.resultadosDaBusca(quantos, temMais, busca)
  const inteira = busca === '' && quantos !== undefined

  useEffect(() => {
    if (mensagem !== null) {
      buscou.current = true
      AccessibilityInfo.announceForAccessibility(mensagem)
    } else if (inteira && buscou.current) {
      buscou.current = false
      AccessibilityInfo.announceForAccessibility(TEXTOS.buscaLimpa)
    }
  }, [mensagem, inteira])

  if (mensagem === null) return null
  return vazia ? <ListaVazia texto={mensagem} /> : <Texto variante="suave">{mensagem}</Texto>
}
