import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Carrega o detalhe de um registro e o recarrega depois de uma ação. Cada recarga termina por si: a que
 * não responde não segura quem espera outra. A que termina depois de uma mais nova é descartada.
 */
export function useDetalhe<T>(id: string, buscar: (id: string) => Promise<T>) {
  const [dados, definirDados] = useState<T | null>(null)
  const [erro, definirErro] = useState<unknown>(null)
  const ultimaPedida = useRef(0)
  const ultimaTerminada = useRef(0)
  const ultimaMostrada = useRef(0)

  /** Diz se a tela ficou com o estado desta recarga, ou com um mais novo. */
  const recarregar = useCallback((): Promise<boolean> => {
    ultimaPedida.current += 1
    const vez = ultimaPedida.current
    const terminar = () => {
      if (vez <= ultimaTerminada.current) return false
      ultimaTerminada.current = vez
      return true
    }
    return buscar(id)
      .then((novos) => {
        if (!terminar()) return
        ultimaMostrada.current = vez
        definirDados(novos)
        definirErro(null)
      })
      .catch((falha) => {
        if (terminar()) definirErro(falha)
      })
      .then(() => ultimaMostrada.current >= vez)
  }, [id, buscar])

  useEffect(() => {
    void recarregar()
  }, [recarregar])

  /** A primeira carga falhou: volta a esperar por ela. */
  const tentarDeNovo = useCallback(() => {
    definirErro(null)
    void recarregar()
  }, [recarregar])

  /** Mostra o que a resposta de uma ação trouxe. As recargas pedidas antes dela já não valem. */
  const mostrar = useCallback((mudar: (atuais: T) => T) => {
    ultimaTerminada.current = ultimaPedida.current
    definirDados((atuais) => atuais && mudar(atuais))
  }, [])

  return { dados, erro, recarregar, tentarDeNovo, mostrar }
}
