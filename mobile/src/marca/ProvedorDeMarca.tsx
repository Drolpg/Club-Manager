// A marca, os temas e os estilos do clube vêm da API (RF-162, ADR-025): sem token, só em memória. A escolha
// de um deles fica no aparelho.
import { useQuery } from '@tanstack/react-query'
import { StatusBar } from 'expo-status-bar'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'
import {
  gravarTema,
  lerTema,
  type BaseDoEstilo,
  type Escolha,
  type NomeDoTema,
} from '@/sessao/armazenamento'
import { TEXTOS } from '@/textos'

import {
  aparenciaDoEstilo,
  ehEstilo,
  estilosDaMarca,
  type Aparencia,
  type EstiloDoClube,
} from './estilos'
import { MARCA_NEUTRA } from './marcaNeutra'
import { estiloDaBarra, temaDoApp, type Tema } from './tema'

export const CHAVE_DA_MARCA = ['marca'] as const
const NOMES: readonly NomeDoTema[] = ['claro', 'escuro', 'neutro']

interface Marca {
  tema: Tema
  /** Com um estilo, o fundo dele. */
  nomeDoTema: NomeDoTema
  /** A cor de texto do clube dentro do destaque, que é escuro em todos os temas. */
  marcaNoDestaque: string
  temaPadrao: NomeDoTema
  nomeDoClube: string
  escudoUrl: string | null
  /** O estilo em uso; vazio com um dos três temas ou enquanto a API não o traz. */
  estilo: EstiloDoClube | null
  estilosDoClube: readonly EstiloDoClube[]
  /** O fundo do estilo escolhido, quando a API diz que ele não está mais em uso. */
  estiloDesativado: BaseDoEstilo | null
  escolherTema: (escolha: Escolha) => Promise<void>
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
  const [escolhido, definirEscolhido] = useState<Escolha | null>(null)
  const consulta = useQuery({
    queryKey: CHAVE_DA_MARCA,
    queryFn: () => resultado(api.aberta.GET('/api/v1/marca/')),
  })

  useEffect(() => {
    void lerTema().then((tema) => {
      if (tema) definirEscolhido(tema)
    })
  }, [])

  const escolherTema = useCallback(async (escolha: Escolha) => {
    definirEscolhido(escolha)
    await gravarTema(escolha)
  }, [])

  const valor = useMemo<Marca>(() => {
    const marca = consulta.data
    const temaPadrao = nomeValido(marca?.tema_padrao) ?? MARCA_NEUTRA.tema_padrao
    const estilos = estilosDaMarca(marca?.estilos)
    const daPessoa = ehEstilo(escolhido) ? escolhido : null
    const estilo = estilos?.find(({ id }) => id === daPessoa?.id) ?? null
    // Sem o estilo, vale o fundo dele: ele foi desativado ou a marca ainda não foi lida.
    const nomeDoTema = ehEstilo(escolhido) ? escolhido.base : (escolhido ?? temaPadrao)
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
      estilo,
      estilosDoClube: estilos ?? [],
      // Só a lista lida diz que ele saiu: a falha na leitura e a API sem o campo não dizem.
      estiloDesativado: daPessoa && estilos && !estilo ? daPessoa.base : null,
      escolherTema,
      ...(estilo && aparenciaDoEstilo(estilo.base, estilo)),
    }
  }, [api.endereco, consulta.data, escolherTema, escolhido])

  // Quem administra pode trocar o fundo: o guardado acompanha, para valer também sem rede.
  const { estilo } = valor
  useEffect(() => {
    if (!estilo || !ehEstilo(escolhido) || escolhido.base === estilo.base) return
    escolherTema({ id: estilo.id, base: estilo.base }).catch(() => undefined)
  }, [estilo, escolhido, escolherTema])

  return (
    <Contexto.Provider value={valor}>
      <StatusBar style={estiloDaBarra(valor.nomeDoTema)} />
      {children}
    </Contexto.Provider>
  )
}

/** Desenha os filhos com outras cores, sem tocar nas do app: é a prévia de um estilo. */
export function ComAparencia({ aparencia, children }: { aparencia: Aparencia; children: ReactNode }) {
  const marca = useMarca()
  const valor = useMemo(() => ({ ...marca, ...aparencia }), [marca, aparencia])
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useMarca(): Marca {
  const marca = useContext(Contexto)
  if (!marca) throw new Error('useMarca precisa estar dentro de ProvedorDeMarca')
  return marca
}
