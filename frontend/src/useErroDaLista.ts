import { useCallback, useState } from 'react'

/**
 * A falha da carga de uma lista, com a nova tentativa: `tentativa` entra nas dependências do efeito que a
 * carrega. A recusa de uma ação fica em outro estado, porque recarregar a lista não a resolve.
 */
export function useErroDaLista() {
  const [erro, definirErro] = useState<unknown>(null)
  const [tentativa, definirTentativa] = useState(0)
  const tentarDeNovo = useCallback(() => {
    definirErro(null)
    definirTentativa((atual) => atual + 1)
  }, [])
  return { erro, definirErro, tentativa, tentarDeNovo }
}
