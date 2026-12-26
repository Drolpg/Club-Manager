import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

/** O filtro em texto de URL: vazio e falso ficam de fora, e o marcado vira `1`, como nas consultas à API. */
function naUrl(filtro: object): string {
  const parametros = new URLSearchParams()
  for (const [nome, valor] of Object.entries(filtro)) {
    if (valor) parametros.set(nome, valor === true ? '1' : String(valor))
  }
  const texto = parametros.toString()
  return texto ? `?${texto}` : ''
}

/** A parte do filtro que não vai para a URL, por visita. Só na memória, e some com a moldura, ao sair. */
export type FiltrosNaMemoria = Map<string, object>

export const ProvedorDeFiltros = createContext<FiltrosNaMemoria | null>(null)

const NENHUM: never[] = []

/** Separa o filtro no que vai para a URL e no que fica na memória. */
function separar<T extends object>(filtro: T, naMemoria: readonly (keyof T)[]) {
  const partes = Object.entries(filtro)
  const fica = (nome: string) => naMemoria.includes(nome as keyof T)
  return {
    daUrl: Object.fromEntries(partes.filter(([nome]) => !fica(nome))),
    daMemoria: Object.fromEntries(partes.filter(([nome]) => fica(nome))),
  }
}

/**
 * O filtro de uma lista, guardado na URL: voltar do detalhe ou repetir o endereço traz a mesma lista. `ler`
 * só aceita o que a tela entende. Abrir a mesma tela de novo, pelo item do menu por exemplo, lê a URL outra
 * vez; o que está sendo digitado no resto da tela fica. Use um filtro só por tela: ele ocupa a URL inteira.
 *
 * O que pode ter dado pessoal vai em `naMemoria`: não entra na URL, que fica no histórico do navegador, e só
 * vale enquanto a pessoa abre um item e volta. Nesse caso, `ler` não deve lê-lo. Passe uma lista fixa.
 */
export function useFiltroDaUrl<T extends object>(
  ler: (parametros: URLSearchParams) => T,
  naMemoria: readonly (keyof T)[] = NENHUM,
): [T, (novo: T) => void] {
  // A chave é nova a cada navegação, até para o mesmo endereço.
  const { key, search, state } = useLocation()
  const navegar = useNavigate()
  const guardados = useContext(ProvedorDeFiltros)
  const lerVisita = (): T => ({ ...ler(new URLSearchParams(search)), ...guardados?.get(key) })
  const [atual, definirAtual] = useState<{
    chave: string
    filtro: T
    /** O que esta tela mandou para a URL e ainda não viu chegar. */
    escrito: { search: string; filtro: T } | null
  }>(() => ({ chave: key, filtro: lerVisita(), escrito: null }))

  if (atual.chave !== key) {
    const nosso = atual.escrito?.search === search
    definirAtual({
      chave: key,
      filtro: nosso && atual.escrito ? atual.escrito.filtro : lerVisita(),
      escrito: nosso ? null : atual.escrito,
    })
  }

  useEffect(() => {
    if (naMemoria.length > 0) guardados?.set(atual.chave, separar(atual.filtro, naMemoria).daMemoria)
  }, [guardados, atual.chave, atual.filtro, naMemoria])

  const definir = useCallback(
    (filtro: T) => {
      const escrito = { search: naUrl(separar(filtro, naMemoria).daUrl), filtro }
      definirAtual((antes) => ({ ...antes, filtro, escrito }))
      // Troca o endereço em vez de empilhar: "voltar" sai da lista, e não desfaz filtro por filtro.
      void navegar({ search: escrito.search }, { replace: true, state })
    },
    [navegar, state, naMemoria],
  )
  return [atual.filtro, definir]
}

// A leitura de cada tipo de filtro. O que não serve é tratado como ausente: o endereço pode ter sido editado.

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i
const DIA = /^[1-9]\d{3}-\d{2}-\d{2}$/
const MES = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/

function diaExiste(dia: string): boolean {
  const data = new Date(`${dia}T00:00:00Z`)
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(dia)
}

/** Os limites da `busca` na API, sem contar os espaços das pontas. */
export const MINIMO_DA_BUSCA = 2
export const MAXIMO_DA_BUSCA = 100

/** Lê os parâmetros pedidos e devolve só os que valem, sem chave para os outros. */
export function lerFiltros(parametros: URLSearchParams) {
  function ler<N extends string>(nomes: N[], serve: (valor: string) => boolean): Partial<Record<N, string>> {
    const lidos: Partial<Record<N, string>> = {}
    for (const nome of nomes) {
      const valor = parametros.get(nome)?.trim()
      if (valor && serve(valor)) lidos[nome] = valor
    }
    return lidos
  }
  const texto = <N extends string>(nome: N, maximo: number, minimo = 1) =>
    ler([nome], (valor) => {
      // Como a API conta: por caractere, e não por unidade do JavaScript.
      const letras = [...valor].length
      return letras >= minimo && letras <= maximo
    })
  return {
    ids: <N extends string>(...nomes: N[]) => ler(nomes, (valor) => UUID.test(valor)),
    dias: <N extends string>(...nomes: N[]) => ler(nomes, (valor) => DIA.test(valor) && diaExiste(valor)),
    mes: <N extends string>(nome: N) => ler([nome], (valor) => MES.test(valor)),
    texto,
    busca: () => texto('busca', MAXIMO_DA_BUSCA, MINIMO_DA_BUSCA),
    /** Só um código que a tela oferece. */
    codigo: <N extends string, C extends string = string>(nome: N, conhecidos: Record<C, string>) =>
      ler([nome], (valor) => Object.hasOwn(conhecidos, valor)) as Partial<Record<N, C>>,
    marcados: <N extends string>(...nomes: N[]) => {
      const lidos: Partial<Record<N, true>> = {}
      for (const nome of nomes) if (parametros.get(nome) === '1') lidos[nome] = true
      return lidos
    },
  }
}
