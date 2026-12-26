// A marca e o tema vêm da API (RF-162, ADR-025): sem token, só em memória. A escolha de tema fica no
// aparelho.
import { useQuery } from '@tanstack/react-query'
import { StatusBar } from 'expo-status-bar'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'
import { gravarTema, lerTema, type NomeDoTema } from '@/sessao/armazenamento'
import { TEXTOS } from '@/textos'

import { MARCA_NEUTRA } from './marcaNeutra'
import { estiloDaBarra, temaDoApp, type Tema } from './tema'

export const CHAVE_DA_MARCA = ['marca'] as const
const NOMES: readonly NomeDoTema[] = ['claro', 'escuro', 'neutro']

interface Marca {
  tema: Tema
  nomeDoTema: NomeDoTema
  /** A cor de texto do clube dentro do destaque, que é escuro em todos os temas. */
  marcaNoDestaque: string
  temaPadrao: NomeDoTema
  nomeDoClube: string
  escudoUrl: string | null
  escolherTema: (nome: NomeDoTema) => Promise<void>
}

const Contexto = createContext<Marca | null>(null)

// Só URL relativa à API: o app nunca carrega imagem de outro servidor, mesmo com uma marca alterada.
export function escudoNaApi(endereco: string, url: string | null | undefined): string | null {
  if (!url || !url.startsWith('/') || url.startsWith('//')) return null
  return `${endereco}${url}`
}

function nomeValido(nome: unknown): NomeDoTema | null {
  return NOMES.find((valido) => valido === nome) ?? null
}

export function ProvedorDeMarca({ children }: { children: ReactNode }) {
  const api = useApi()
  const [escolhido, definirEscolhido] = useState<NomeDoTema | null>(null)
  const consulta = useQuery({
    queryKey: CHAVE_DA_MARCA,
    queryFn: () => resultado(api.aberta.GET('/api/v1/marca/')),
  })

  useEffect(() => {
    void lerTema().then((tema) => {
      if (tema) definirEscolhido(tema)
    })
  }, [])

  const escolherTema = useCallback(async (nome: NomeDoTema) => {
    definirEscolhido(nome)
    await gravarTema(nome)
  }, [])

  const valor = useMemo<Marca>(() => {
    const marca = consulta.data
    const temaPadrao = nomeValido(marca?.tema_padrao) ?? MARCA_NEUTRA.tema_padrao
    const nomeDoTema = escolhido ?? temaPadrao
    const temaDaApi = (nome: NomeDoTema) =>
      temaDoApp(marca?.temas?.[nome] as Record<string, string> | undefined, MARCA_NEUTRA.temas[nome])
    const tema = temaDaApi(nomeDoTema)
    return {
      tema,
      nomeDoTema,
      // O tema neutro não leva cor do clube no destaque.
      marcaNoDestaque: nomeDoTema === 'neutro' ? tema.destaqueAcao : temaDaApi('escuro').textoDestaque,
      temaPadrao,
      nomeDoClube: marca?.nome_do_clube || TEXTOS.nomePadraoDoClube,
      escudoUrl: escudoNaApi(api.endereco, marca?.escudo_url),
      escolherTema,
    }
  }, [api.endereco, consulta.data, escolherTema, escolhido])

  return (
    <Contexto.Provider value={valor}>
      <StatusBar style={estiloDaBarra(valor.nomeDoTema)} />
      {children}
    </Contexto.Provider>
  )
}

export function useMarca(): Marca {
  const marca = useContext(Contexto)
  if (!marca) throw new Error('useMarca precisa estar dentro de ProvedorDeMarca')
  return marca
}
