import { useState, type Dispatch, type SetStateAction } from 'react'
import { useLocation } from 'react-router'

/**
 * Um filtro que nasce da URL e depois é da tela. Abrir a mesma tela de novo, pelo item do menu por exemplo, lê a
 * URL outra vez: sem isso, o filtro com que se chegou pelo Início ficaria. Só o filtro volta ao começo; o que
 * está sendo digitado no resto da tela fica.
 */
export function useFiltroDaUrl<T>(
  ler: (parametros: URLSearchParams) => T,
): [T, Dispatch<SetStateAction<T>>] {
  // A chave é nova a cada navegação, até para o mesmo endereço.
  const { key, search } = useLocation()
  const [lida, definirLida] = useState(key)
  const [filtro, definirFiltro] = useState(() => ler(new URLSearchParams(search)))
  if (lida !== key) {
    definirLida(key)
    definirFiltro(() => ler(new URLSearchParams(search)))
  }
  return [filtro, definirFiltro]
}
