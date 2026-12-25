import { useNavigation, useRoute } from 'expo-router'
import { useEffect } from 'react'

import { useNavegarNoFoco } from './useNavegarNoFoco'

const INICIO = '(abertura)'

interface Rota {
  key?: string
  name: string
  state?: { index?: number; routes: Rota[] }
}

/** As abas sem a tela `chave`, com a do Início presente; o que está embaixo da tela fica como estava. */
function semATela(abas: Rota[], chave: string): Rota[] {
  const restantes = abas.flatMap((aba) => {
    const pilha = aba.state
    const posicao = pilha?.routes.findIndex((rota) => rota.key === chave) ?? -1
    if (!pilha || posicao < 0) return [aba]
    // Sem mais nada na pilha, a aba recomeça pela raiz dela quando for aberta.
    if (pilha.routes.length === 1) return []
    const routes = pilha.routes.filter((rota) => rota.key !== chave)
    const atual = pilha.index ?? pilha.routes.length - 1
    return [{ ...aba, state: { ...pilha, routes, index: Math.max(0, posicao <= atual ? atual - 1 : atual) } }]
  })
  return restantes.some((aba) => aba.name === INICIO) ? restantes : [{ name: INICIO }, ...restantes]
}

/**
 * A API deixou de dar acesso à área: a tela sai da pilha da aba em que está, para não ficar nela, vazia, e a
 * pessoa vai ao Início. É uma ação só: voltar a pilha até a raiz fecharia o formulário aberto embaixo, e a
 * recusa dele deixaria passar a ação seguinte.
 */
export function useSairDaArea(semAcesso: boolean): void {
  const navegacao = useNavigation()
  const { key } = useRoute()
  const navegarNoFoco = useNavegarNoFoco()

  useEffect(() => {
    if (!semAcesso) return
    navegarNoFoco(() => {
      const abas = navegacao.getParent()
      if (!abas) return
      const estado = abas.getState()
      const routes = semATela(estado.routes as Rota[], key)
      const index = routes.findIndex((aba) => aba.name === INICIO)
      // O histórico das abas é refeito a partir da que fica à frente.
      abas.reset({ ...estado, routes, index, history: undefined } as Parameters<typeof abas.reset>[0])
    })
  }, [semAcesso, navegacao, key, navegarNoFoco])
}
