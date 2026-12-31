// A sessão do aplicativo no aparelho: abrir, entrar, sair e o fim da sessão em qualquer 401 (RN-028, ADR-023,
// ADR-025). Nada da pessoa fica no aparelho além do token; os dados ficam só em memória.
import NetInfo from '@react-native-community/netinfo'
import { focusManager, isCancelledError, useQueryClient, type QueryKey } from '@tanstack/react-query'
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
import { apagarAnexos, apagarEnvios } from '@/arquivos/anexos'
import { apagarFotosDosSeletores } from '@/arquivos/fotosDosSeletores'
import { limparConfirmacaoForte } from '@/seguranca/confirmacaoForte'
import { TEXTOS } from '@/textos'

import { dadosDoAparelho, garantirInstalacao } from './aparelho'
import * as armazenamento from './armazenamento'
import { proximo, type EstadoDaSessao, type EventoDaSessao } from './estado'
import { criarFila } from './fila'
import * as google from './google'

export type Usuario = components['schemas']['Usuario']
type RespostaDeLogin = components['schemas']['LoginDoAppResposta']
export type DadosDoCadastroComGoogle = Omit<components['schemas']['CadastroGoogleDoAppRequest'], 'aparelho'>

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
  /** O cadastro pelo convite com o Google, que já abre a sessão como o login. */
  cadastrarComGoogle: (dados: DadosDoCadastroComGoogle) => Promise<void>
  sair: () => Promise<void>
  /** Para depois que a própria API confirmou que a sessão deste aparelho acabou: só limpa o que é local. */
  sairDesteAparelho: () => Promise<void>
  tentarDeNovo: () => Promise<void>
  /** Relê os dados da própria conta, para quando um deles muda com o app aberto. */
  atualizar: () => Promise<void>
  /** Quem acompanha a repetição de um encerramento pendente (por exemplo, para esquecer o token de push). */
  aoRepetirEncerramento: (ouvinte: () => void) => () => void
}

const Contexto = createContext<Sessao | null>(null)

// Cada etapa da limpeza vale sozinha: a que falha não prende as outras nem a saída.
async function tentar(etapa: () => unknown): Promise<void> {
  try {
    await etapa()
  } catch {
    // O que não saiu agora sai na próxima saída ou na abertura sem sessão.
  }
}

export function ProvedorDeSessao({ children }: { children: ReactNode }) {
  const api = useApi()
  const cliente = useQueryClient()
  const [estado, definirEstado] = useState<EstadoDaSessao>('INICIANDO')
  const [usuario, definirUsuario] = useState<Usuario | null>(null)
  const [aviso, definirAviso] = useState<string | null>(null)
  const estadoAtual = useRef<EstadoDaSessao>('INICIANDO')
  // Ligado do início do encerramento até o próximo login: vários 401 juntos encerram uma vez só.
  const encerrando = useRef(false)
  // Só enquanto um "Sair" roda: o segundo toque não faz outro pedido.
  const saindo = useRef(false)
  const ouvintesDaRepeticao = useRef(new Set<() => void>())
  // Gravar, comparar e apagar o encerramento pendente, um de cada vez.
  const [noPendente] = useState(() => criarFila())

  const aplicar = useCallback((evento: EventoDaSessao) => {
    estadoAtual.current = proximo(estadoAtual.current, evento)
    definirEstado(estadoAtual.current)
  }, [])

  const limparDadosDoUsuario = useCallback(async () => {
    // O token sai da memória antes de tudo: resposta de pedido feito com ele é descartada pelo cliente.
    api.definirToken(null)
    limparConfirmacaoForte()
    await tentar(armazenamento.apagarToken)
    await tentar(() => cliente.cancelQueries())
    const daConta = ({ queryKey }: { queryKey: QueryKey }) => !CONSULTAS_PUBLICAS.has(String(queryKey[0]))
    await tentar(() => cliente.removeQueries({ predicate: daConta }))
    await tentar(() => cliente.getMutationCache().clear())
    // Os anexos baixados e comprovantes de envio saem junto com os dados do usuário (ADR-025).
    await tentar(apagarAnexos)
    await tentar(apagarEnvios)
    await tentar(apagarFotosDosSeletores)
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

  // O encerramento na API usa o token guardado só para isso, pela instância aberta: o 401 dele não encerra a
  // sessão de quem entrou depois. 2xx ou 401 encerram de vez; sem rede, o pendente fica.
  const encerrarNaApi = useCallback(
    async (token: string) => {
      try {
        const { response } = await api.aberta.DELETE('/api/v1/acesso/app/sessao/', {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!response.ok && response.status !== 401) return
        // Só se o pendente ainda for este: a resposta atrasada de uma saída não apaga o de outra.
        await noPendente(async () => {
          if ((await armazenamento.lerEncerramentoPendente()) === token) {
            await armazenamento.apagarEncerramentoPendente()
          }
        })
      } catch {
        // Sem rede: repete na próxima abertura ou quando a rede voltar.
      }
    },
    [api, noPendente],
  )

  // Quem acompanha é avisado antes de qualquer espera: na abertura, ainda com o app iniciando.
  const repetir = useCallback(
    (pendente: string) => {
      for (const ouvinte of ouvintesDaRepeticao.current) ouvinte()
      void encerrarNaApi(pendente)
    },
    [encerrarNaApi],
  )

  // A leitura entra na fila do pendente: com um login apagando-o, ela só vê o que sobrou.
  const repetirEncerramento = useCallback(async () => {
    const pendente = await noPendente(armazenamento.lerEncerramentoPendente)
    if (pendente) repetir(pendente)
  }, [noPendente, repetir])

  // A cada volta da rede, um encerramento pendente é repetido.
  useEffect(() => {
    let conectado: boolean | null = null
    return NetInfo.addEventListener((situacao) => {
      const agora = situacao.isConnected !== false
      if (conectado === false && agora) void repetirEncerramento()
      conectado = agora
    })
  }, [repetirEncerramento])

  useEffect(() => {
    let ativo = true
    // Anexos e envios que tenham ficado de uma execução anterior saem na abertura (ADR-025).
    apagarAnexos()
    apagarEnvios()
    void (async () => {
      await garantirInstalacao()
      // Os dois são lidos antes do pedido: uma resposta rápida apagaria o pendente antes da comparação.
      const guardado = await armazenamento.lerToken()
      const pendente = await armazenamento.lerEncerramentoPendente()
      // Token igual ao pendente é uma saída já decidida. Ele sai do aparelho antes do pedido: se ficasse, a
      // abertura seguinte diria a quem saiu que a sessão terminou.
      const jaSaiu = guardado !== null && guardado === pendente
      if (jaSaiu) await armazenamento.apagarToken()
      if (pendente) repetir(pendente)
      const token = jaSaiu ? null : guardado
      if (!ativo) return
      if (!token) {
        // Sem sessão, ninguém vai recuperar a foto que ficou: ela não pode chegar à conta seguinte.
        apagarFotosDosSeletores()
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
      // O login na mesma instalação já encerra, na API, a sessão anterior dela.
      await noPendente(armazenamento.apagarEncerramentoPendente)
      api.definirToken(resposta.token_de_acesso)
      encerrando.current = false
      // O token não vai para o cache: só o usuário e a sessão.
      cliente.setQueryData(CHAVE_DA_SESSAO, { usuario: resposta.usuario, sessao: resposta.sessao })
      definirUsuario(resposta.usuario)
      definirAviso(null)
      aplicar('ENTROU')
    },
    [api, aplicar, cliente, noPendente],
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

  // O mesmo caminho do login: token no armazenamento seguro, encerramento pendente apagado e a sessão no
  // cache, sem o token. A escolha de conta é desfeita com qualquer resposta (RF-155, ADR-023).
  const cadastrarComGoogle = useCallback(
    async (dados: DadosDoCadastroComGoogle) => {
      try {
        const aparelho = await dadosDoAparelho()
        const resposta = await resultado(
          api.aberta.POST('/api/v1/acesso/app/cadastros/google/', { body: { ...dados, aparelho } }),
        )
        await concluirLogin(resposta)
      } finally {
        await google.desfazer()
      }
    },
    [api, concluirLogin],
  )

  // Sem pedido e sem o aviso de sessão terminada: foi a pessoa que a encerrou.
  const sairDesteAparelho = useCallback(async () => {
    encerrando.current = true
    await limparDadosDoUsuario()
    definirAviso(null)
    aplicar('SAIU')
  }, [aplicar, limparDadosDoUsuario])

  // Sair não espera a rede (ADR-025): o token sai da memória, fica guardado só como encerramento pendente, o
  // aparelho é limpo e a entrada aparece. O pedido à API vai depois, sem ninguém esperando por ele.
  const sair = useCallback(async () => {
    if (saindo.current) return
    saindo.current = true
    encerrando.current = true
    try {
      const token = api.lerToken()
      api.definirToken(null)
      // Guardado antes da limpeza: um app fechado no meio não volta a abrir com essa sessão. A falha ao
      // guardar não segura a saída.
      if (token) await tentar(() => noPendente(() => armazenamento.gravarEncerramentoPendente(token)))
      await sairDesteAparelho()
      // Depois de o token sair do aparelho: uma resposta rápida apagaria o pendente com o token ainda lá.
      if (token) void encerrarNaApi(token)
    } finally {
      saindo.current = false
    }
  }, [api, encerrarNaApi, noPendente, sairDesteAparelho])

  const tentarDeNovo = useCallback(async () => {
    aplicar('TENTAR_DE_NOVO')
    await conferir()
  }, [aplicar, conferir])

  const aoRepetirEncerramento = useCallback((ouvinte: () => void) => {
    ouvintesDaRepeticao.current.add(ouvinte)
    return () => {
      ouvintesDaRepeticao.current.delete(ouvinte)
    }
  }, [])

  const valor = useMemo<Sessao>(
    () => ({
      estado,
      usuario,
      aviso,
      entrarComSenha,
      entrarComGoogle,
      cadastrarComGoogle,
      sair,
      sairDesteAparelho,
      tentarDeNovo,
      atualizar: conferir,
      aoRepetirEncerramento,
    }),
    [
      estado,
      usuario,
      aviso,
      entrarComSenha,
      entrarComGoogle,
      cadastrarComGoogle,
      sair,
      sairDesteAparelho,
      tentarDeNovo,
      conferir,
      aoRepetirEncerramento,
    ],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useSessao(): Sessao {
  const sessao = useContext(Contexto)
  if (!sessao) throw new Error('useSessao precisa estar dentro de ProvedorDeSessao')
  return sessao
}
