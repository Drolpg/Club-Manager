// O relatório lido na tela (RF-205, RN-058): os mesmos parâmetros do pedido, sem pedido nem arquivo. Só em
// memória, como tudo do usuário (ADR-025).
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useCallback, useRef, useState } from 'react'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

import { CHAVE_DOS_TIPOS } from './consultas'

export type RelatorioNaTela = components['schemas']['RelatorioNaTela']
export type TabelaNaTela = components['schemas']['TabelaNaTela']
export type Linha = TabelaNaTela['linhas'][number]

/** Um relatório e os parâmetros dele, como no pedido do arquivo. */
export interface ConsultaDeRelatorio {
  tipo: string
  parametros: Record<string, unknown>
}

interface Parte {
  tabela: number
  a_partir_de: number
}

interface Parametros {
  mes?: string
  de?: string
  ate?: string
  so_pendentes?: boolean
}

function buscar(
  api: ReturnType<typeof useApi>,
  { tipo, parametros }: ConsultaDeRelatorio,
  parte?: Parte,
): Promise<RelatorioNaTela> {
  const query = { tipo, ...(parametros as Parametros), ...parte }
  return resultado(api.logada.GET('/api/v1/relatorios/em-tela/', { params: { query } }))
}

const chaveDe = ({ tipo, parametros }: ConsultaDeRelatorio) =>
  ['relatorios', 'na-tela', tipo, parametros] as const

/** Os parâmetros do endereço, que são entrada externa: só os nomes conhecidos, e quem os confere é a API. */
export function consultaDaRota(rota: Record<string, string | string[] | undefined>): ConsultaDeRelatorio {
  const texto = (nome: string) => (typeof rota[nome] === 'string' ? rota[nome] : undefined)
  const parametros: Parametros = {}
  for (const nome of ['mes', 'de', 'ate'] as const) {
    const valor = texto(nome)
    if (valor !== undefined) parametros[nome] = valor
  }
  if (texto('so_pendentes') !== undefined) parametros.so_pendentes = texto('so_pendentes') === 'true'
  return { tipo: texto('tipo') ?? '', parametros: { ...parametros } }
}

/**
 * Busca o relatório e só então abre a tela dele: uma recusa, como a do período longo, aparece no formulário,
 * ao lado do que precisa mudar.
 */
export function useVerNaTela() {
  const api = useApi()
  const cliente = useQueryClient()
  const [erro, definirErro] = useState<unknown>(null)
  const [carregando, definirCarregando] = useState(false)
  // O estado só vale no próximo desenho: a referência impede que o toque repetido abra duas telas.
  const buscando = useRef(false)
  const limpar = useCallback(() => definirErro(null), [])

  async function abrir(consulta: ConsultaDeRelatorio) {
    if (buscando.current) return
    buscando.current = true
    definirCarregando(true)
    definirErro(null)
    try {
      await cliente.fetchQuery({
        queryKey: chaveDe(consulta),
        queryFn: () => buscar(api, consulta),
        // Sem rede falha na hora: nada fica em fila para depois.
        networkMode: 'always',
        retry: false,
        staleTime: 0,
      })
      const { tipo, parametros } = consulta
      const daRota = Object.entries(parametros).map(([nome, valor]) => [nome, String(valor)])
      router.push({ pathname: '/relatorio/na-tela', params: { tipo, ...Object.fromEntries(daRota) } })
    } catch (falha) {
      definirErro(falha)
      // Uma recusa indica que o acesso mudou: os tipos são perguntados de novo (ADR-026).
      if (falha instanceof ErroDaApi && falha.status === 403) {
        void cliente.invalidateQueries({ queryKey: CHAVE_DOS_TIPOS })
      }
    } finally {
      buscando.current = false
      definirCarregando(false)
    }
  }

  return { abrir, erro, carregando, limpar }
}

/** O relatório aberto. Ele não se renova sozinho enquanto é lido: só quando a pessoa puxa a tela. */
export function useRelatorioNaTela(consulta: ConsultaDeRelatorio) {
  const api = useApi()
  return useQuery({
    queryKey: chaveDe(consulta),
    queryFn: () => buscar(api, consulta),
    retry: false,
    staleTime: Infinity,
    refetchOnReconnect: false,
  })
}

/**
 * As linhas de cada tabela que já chegaram. O relatório é montado de novo a cada parte: se ele mudou, a
 * emenda repetiria ou pularia linhas, e a tabela para de crescer. O total de linhas não basta para saber: uma que
 * sai e outra que entra o deixam igual.
 */
export function usePartes(consulta: ConsultaDeRelatorio, relatorio: RelatorioNaTela) {
  const api = useApi()
  const [partes, definirPartes] = useState(() =>
    relatorio.tabelas.map((tabela) => ({ linhas: tabela.linhas, mudou: false })),
  )
  const [carregando, definirCarregando] = useState(false)
  const [falha, definirFalha] = useState<{ indice: number; erro: unknown } | null>(null)
  const buscando = useRef(false)

  async function carregarMais(indice: number) {
    const tabela = relatorio.tabelas[indice]
    const atual = partes[indice]
    if (!tabela || !atual || buscando.current) return
    buscando.current = true
    definirCarregando(true)
    definirFalha(null)
    try {
      const parte = { tabela: tabela.posicao, a_partir_de: atual.linhas.length }
      const chegou = (await buscar(api, consulta, parte)).tabelas[0]
      const mudou = chegou?.versao !== tabela.versao
      const linhas = mudou ? atual.linhas : [...atual.linhas, ...(chegou?.linhas ?? [])]
      definirPartes((antes) => antes.map((uma, i) => (i === indice ? { linhas, mudou } : uma)))
    } catch (erro) {
      definirFalha({ indice, erro })
    } finally {
      buscando.current = false
      definirCarregando(false)
    }
  }

  return { partes, carregando, falha, carregarMais }
}
