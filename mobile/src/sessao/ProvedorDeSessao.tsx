// A sessão do aplicativo no aparelho: abrir, entrar, sair e o fim da sessão em qualquer 401 (RN-028, ADR-023,
// ADR-025). Nada da pessoa fica no aparelho além do token; os dados ficam só em memória.
import { focusManager, isCancelledError, useQueryClient } from '@tanstack/react-query'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AppState } from 'react-native'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { TEXTOS } from '@/textos'

import { dadosDoAparelho, garantirInstalacao } from './aparelho'
import * as armazenamento from './armazenamento'
import { proximo, type EstadoDaSessao, type EventoDaSessao } from './estado'
import * as google from './google'

export type Usuario = components['schemas']['Usuario']
type RespostaDeLogin = components['schemas']['LoginDoAppResposta']

export const CHAVE_DA_SESSAO = ['sessao'] as const
// Públicas: continuam em memória depois da saída, para a tela de entrada não piscar.
const CONSULTAS_PUBLICAS = new Set(['marca', 'configuracao'])

interface Sessao {
  estado: EstadoDaSessao
  usuario: Usuario | null
  /** Texto do catálogo mostrado na entrada quando a sessão terminou sem a pessoa sair. */
  aviso: string | null
  entrarComSenha: (identificador: string, senha: string) => Promise<void>
  entrarComGoogle: () => Promise<'cancelado' | void>
  sair: () => Promise<void>
  tentarDeNovo: () => Promise<void>
}

const Contexto = createContext<Sessao | null>(null)

export function ProvedorDeSessao({ children }: { children: ReactNode }) {
  const api = useApi()
  const cliente = useQueryClient()
  const [estado, definirEstado] = useState<EstadoDaSessao>('INICIANDO')
  const [usuario, definirUsuario] = useState<Usuario | null>(null)
  const [aviso, definirAviso] = useState<string | null>(null)
  const estadoAtual = useRef<EstadoDaSessao>('INICIANDO')
  // Ligado do início do encerramento até o próximo login: vários 401 juntos encerram uma vez só.
  const encerrando = useRef(false)

  const aplicar = useCallback((evento: EventoDaSessao) => {
    estadoAtual.current = proximo(estadoAtual.current, evento)
    definirEstado(estadoAtual.current)
  }, [])

  const limparDadosDoUsuario = useCallback(async () => {
    // O token sai da memória antes de tudo: resposta de pedido feito com ele é descartada pelo cliente.
    api.definirToken(null)
    await armazenamento.apagarToken()
    await cliente.cancelQueries()
    cliente.removeQueries({ predicate: (consulta) => !CONSULTAS_PUBLICAS.has(String(consulta.queryKey[0])) })
    cliente.getMutationCache().clear()
    definirUsuario(null)
  }, [api, cliente])

  const perderSessao = useCallback(async () => {
    if (encerrando.current) return
    encerrando.current = true
    await limparDadosDoUsuario()
    definirAviso(TEXTOS.sessaoTerminou)
    aplicar('NAO_AUTENTICADO')
  }, [aplicar, limparDadosDoUsuario])

  useEffect(() => {
    api.aoNaoAutenticado(() => void perderSessao())
  }, [api, perderSessao])

  // Sem pausa sem rede (networkMode 'always'): sem rede, falha na hora e o app mostra "Sem conexão".
  const conferir = useCallback(async () => {
    try {
      const dados = await cliente.fetchQuery({
        queryKey: CHAVE_DA_SESSAO,
        queryFn: () => resultado(api.logada.GET('/api/v1/acesso/app/sessao/')),
        networkMode: 'always',
        retry: false,
        staleTime: 0,
      })
      definirUsuario(dados.usuario)
      aplicar('CONFIRMADA')
    } catch (erro) {
      // O 401 já encerrou a sessão (pelo cliente), e o encerramento cancela esta leitura; a resposta de
      // outra sessão também não conta. Só o resto é falta de rede ou de servidor.
      if (encerrando.current || isCancelledError(erro)) return
      if (erro instanceof ErroDaApi && (erro.status === 401 || erro.codigo === 'SESSAO_TROCADA')) return
      aplicar('SEM_REDE')
    }
  }, [api, aplicar, cliente])

  useEffect(() => {
    let ativo = true
    void (async () => {
      await garantirInstalacao()
      const token = await armazenamento.lerToken()
      if (!ativo) return
      if (!token) {
        aplicar('SEM_TOKEN')
        return
      }
      api.definirToken(token)
      aplicar('COM_TOKEN')
      await conferir()
    })()
    return () => {
      ativo = false
    }
    // Só na abertura do app.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Ao voltar do segundo plano, um encerramento à distância aparece logo, com uma leitura só.
  useEffect(() => {
    const assinatura = AppState.addEventListener('change', (situacao) => {
      focusManager.setFocused(situacao === 'active')
      if (situacao === 'active' && estadoAtual.current === 'DENTRO') void conferir()
    })
    return () => assinatura.remove()
  }, [conferir])

  const concluirLogin = useCallback(
    async (resposta: RespostaDeLogin) => {
      await armazenamento.gravarToken(resposta.token_de_acesso)
      api.definirToken(resposta.token_de_acesso)
      encerrando.current = false
      // O token não vai para o cache: só o usuário e a sessão.
      cliente.setQueryData(CHAVE_DA_SESSAO, { usuario: resposta.usuario, sessao: resposta.sessao })
      definirUsuario(resposta.usuario)
      definirAviso(null)
      aplicar('ENTROU')
    },
    [api, aplicar, cliente],
  )

  // Chamadas diretas, fora do cache de mutações: a senha e a credencial nunca ficam guardadas em memória.
  const entrarComSenha = useCallback(
    async (identificador: string, senha: string) => {
      const aparelho = await dadosDoAparelho()
      const resposta = await resultado(
        api.aberta.POST('/api/v1/acesso/app/sessao/', { body: { identificador, senha, aparelho } }),
      )
      await concluirLogin(resposta)
    },
    [api, concluirLogin],
  )

  const entrarComGoogle = useCallback(async (): Promise<'cancelado' | void> => {
    const escolha = await google.entrar()
    if (escolha.tipo === 'cancelado') return 'cancelado'
    if (escolha.tipo === 'indisponivel') {
      throw new ErroDaApi(0, 'GOOGLE_INDISPONIVEL_NO_APARELHO', TEXTOS.googleIndisponivel)
    }
    try {
      const aparelho = await dadosDoAparelho()
      const corpo = { credencial: escolha.credencial, aparelho }
      const resposta = await resultado(api.aberta.POST('/api/v1/acesso/app/sessao/google/', { body: corpo }))
      await concluirLogin(resposta)
    } finally {
      await google.desfazer()
    }
  }, [api, concluirLogin])

  // Sair vale com qualquer resposta, inclusive sem rede: o token apagado não pode mais ser usado por ninguém.
  const sair = useCallback(async () => {
    encerrando.current = true
    try {
      await resultado(api.logada.DELETE('/api/v1/acesso/app/sessao/'))
    } catch {
      // A sessão na API acaba pelo prazo sem uso ou em "meus aparelhos".
    }
    await limparDadosDoUsuario()
    definirAviso(null)
    aplicar('SAIU')
  }, [api, aplicar, limparDadosDoUsuario])

  const tentarDeNovo = useCallback(async () => {
    aplicar('TENTAR_DE_NOVO')
    await conferir()
  }, [aplicar, conferir])

  const valor = useMemo<Sessao>(
    () => ({ estado, usuario, aviso, entrarComSenha, entrarComGoogle, sair, tentarDeNovo }),
    [estado, usuario, aviso, entrarComSenha, entrarComGoogle, sair, tentarDeNovo],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useSessao(): Sessao {
  const sessao = useContext(Contexto)
  if (!sessao) throw new Error('useSessao precisa estar dentro de ProvedorDeSessao')
  return sessao
}
