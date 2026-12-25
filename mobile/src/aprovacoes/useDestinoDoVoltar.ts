import { useCanGoBack, useNavigation, useRoute } from 'expo-router'

import { TEXTOS } from '@/textos'

// As telas que têm nome próprio no link de volta; para as outras, ele diz só "Voltar".
const NOMES: Partial<Record<string, string>> = {
  index: TEXTOS.abaInicio,
  aprovacoes: TEXTOS.aprovacoesTitulo,
}

/** Para onde "Voltar" leva: o nome da tela que está embaixo desta na aba, e não o que o endereço diz. */
export function useDestinoDoVoltar(): string | undefined {
  const podeVoltar = useCanGoBack()
  const navegacao = useNavigation()
  const { key } = useRoute()
  const rotas = navegacao.getState()?.routes ?? []
  const embaixo = rotas[rotas.findIndex((rota) => rota.key === key) - 1]
  if (embaixo) return NOMES[embaixo.name]
  // Sozinha na aba: volta ao Início, ou, sem nada para onde voltar, à lista de Aprovações.
  return podeVoltar ? TEXTOS.abaInicio : TEXTOS.aprovacoesTitulo
}
