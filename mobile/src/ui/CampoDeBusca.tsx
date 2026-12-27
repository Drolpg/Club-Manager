import { useRef } from 'react'

import { Campo } from './Campo'
import { MAXIMO_DA_BUSCA } from './useBuscaDigitada'

interface Props {
  /** Diz onde a API procura. */
  rotulo: string
  valor: string
  aoMudar: (valor: string) => void
  testID: string
}

/**
 * Depois de "Limpar busca", o teclado ainda pode mandar letras emendadas ao texto antigo, se a pessoa digitou
 * antes de o campo do aparelho se esvaziar. Elas chegam uma a uma: só esse caso perde o texto antigo.
 */
function useSemOTextoApagado(aoMudar: (valor: string) => void) {
  const apagado = useRef<{ antigo: string; depois: string } | null>(null)
  return {
    limpar: (antigo: string) => {
      apagado.current = { antigo, depois: '' }
      aoMudar('')
    },
    mudar: (novo: string) => {
      const atual = apagado.current
      if (atual && novo.length === atual.antigo.length + atual.depois.length + 1) {
        if (novo.startsWith(atual.antigo + atual.depois)) {
          atual.depois = novo.slice(atual.antigo.length)
          aoMudar(atual.depois)
          return
        }
      }
      apagado.current = null
      aoMudar(novo)
    },
  }
}

// O campo de busca de uma lista, sempre à vista acima dela. O que se procura pode ser o nome ou o e-mail de
// alguém: o preenchimento automático do sistema não o guarda.
export function CampoDeBusca({ aoMudar, ...resto }: Props) {
  const { limpar, mudar } = useSemOTextoApagado(aoMudar)
  return (
    <Campo
      {...resto}
      aoMudar={mudar}
      aoLimpar={() => limpar(resto.valor)}
      maxLength={MAXIMO_DA_BUSCA}
      returnKeyType="search"
      autoCapitalize="none"
      autoComplete="off"
      importantForAutofill="no"
    />
  )
}
