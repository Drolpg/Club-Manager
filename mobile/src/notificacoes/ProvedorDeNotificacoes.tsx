// O que o app faz com as notificações do sistema enquanto está montado: canais, comportamento com o app
// aberto, permissão, registro do token e o toque que abriu o app fechado. Fica dentro da sessão e observa o
// estado dela; a sessão não conhece este provedor.
import { useQueryClient } from '@tanstack/react-query'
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
import { AppState, Platform } from 'react-native'

import { abriuPorLinkMaisNovo, descartarLinkEmEspera } from '@/links/abertura'
import { criarFila } from '@/sessao/fila'
import { useSessao } from '@/sessao/ProvedorDeSessao'

import { atualizarNotificacoes, useRegistrarAparelho } from './caixa'
import {
  aoChegarComAppAberto,
  aoTocar,
  aoTrocarToken,
  criarCanais,
  esquecerToken,
  esquecerUltimoToque,
  estadoDaPermissao,
  naoMostrarComAppAberto,
  obterToken,
  pedirPermissao,
  pushDisponivel,
  retirarDaBandeja,
  ultimoToque,
  type EstadoDaPermissao,
} from './sistema'

// Android 13: a partir dele, a permissão de notificação é pedida, e o canal tem de existir antes do pedido.
const ANDROID_COM_PERMISSAO = 33
// Quanto o registro espera o provedor esquecer o token de quem saiu antes de seguir.
const LIMITE_DO_ESQUECIMENTO_MS = 10_000

interface Notificacoes {
  /** O estado da permissão no aparelho, lido ao abrir e ao voltar do segundo plano; nunca guardado. */
  permissao: EstadoDaPermissao | null
  /** O cartão do Início: push no build, permissão ainda não decidida e nenhuma decisão nesta abertura. */
  cartaoVisivel: boolean
  dispensarCartao: () => void
  /** Pede a permissão do sistema; só por um toque da pessoa (RF-157). */
  pedir: () => Promise<void>
  /** O ID da notificação de um toque no push, à espera da área logada para ser aberto. */
  toqueEmEspera: string | null
  /** Tira o toque da espera: a área logada já o abriu. */
  atenderToque: () => void
}

const Contexto = createContext<Notificacoes | null>(null)

// Resolve quando o pedido termina ou quando o limite passa, e diz se foi o limite.
function comLimite(pedido: Promise<unknown>): Promise<boolean> {
  return new Promise((resolver) => {
    const limite = setTimeout(() => resolver(true), LIMITE_DO_ESQUECIMENTO_MS)
    void pedido.then(() => {
      clearTimeout(limite)
      resolver(false)
    })
  })
}

// Os canais precisam existir antes do primeiro push. No Android 12 ou anterior a permissão já vem dada; no 13
// ou mais, sem a permissão, eles nascem logo antes do pedido.
async function prepararCanais(permissao: EstadoDaPermissao): Promise<void> {
  if (Number(Platform.Version) < ANDROID_COM_PERMISSAO || permissao === 'concedida') await criarCanais()
}

export function ProvedorDeNotificacoes({ children }: { children: ReactNode }) {
  // O aviso de sessão terminada só existe quando a sessão acabou sem a pessoa sair (um 401).
  const { estado, aviso, aoRepetirEncerramento } = useSessao()
  const cliente = useQueryClient()
  const registrarAparelho = useRegistrarAparelho()
  const [permissao, definirPermissao] = useState<EstadoDaPermissao | null>(null)
  // "Agora não" ou um pedido feito: o cartão some até a próxima abertura, sem nada gravado no aparelho.
  const [decididaNestaAbertura, definirDecidida] = useState(false)
  const estadoAtual = useRef(estado)
  estadoAtual.current = estado
  const estadoAnterior = useRef(estado)
  const limpouNaSaida = useRef(false)
  // Só qual token já foi registrado nesta sessão, em memória, para não repetir o pedido.
  const registrado = useRef<string | null>(null)
  // Um registro de cada vez, numa fila por sessão: o pedido parado de quem saiu não segura o de quem entrou.
  const filaDoRegistro = useRef(criarFila())
  // Os esquecimentos ainda em voo, cada um até o limite: o registro seguinte espera por eles.
  const esquecimento = useRef<Promise<unknown>>(Promise.resolve())
  // Sobe a cada vez que a sessão deixa de estar confirmada: o token obtido para uma não serve à seguinte.
  const geracao = useRef(0)
  // O toque no push, só em memória, à espera da sessão confirmada; sem sessão, é descartado (RN-029).
  const [toqueEmEspera, definirToque] = useState<string | null>(null)

  // Fora da sessão o toque não espera: o login seguinte não abre aquela notificação.
  const descartarToque = useCallback(() => {
    definirToque(null)
    esquecerUltimoToque().catch(() => undefined)
  }, [])

  const guardarToque = useCallback(
    (id: string | null) => {
      if (!id) return
      if (estadoAtual.current === 'FORA') descartarToque()
      else definirToque(id)
    },
    [descartarToque],
  )

  const lerPermissao = useCallback(async () => {
    const atual = await estadoDaPermissao()
    definirPermissao(atual)
    return atual
  }, [])

  // A falha não aparece para a pessoa: a próxima volta ao primeiro plano tenta de novo.
  const registrar = useCallback(
    (tokenTrocado?: string) => {
      const daSessao = geracao.current
      const mesmaSessao = () => daSessao === geracao.current && estadoAtual.current === 'DENTRO'
      return filaDoRegistro.current(async () => {
        await esquecimento.current
        if (!mesmaSessao()) return
        const token = tokenTrocado ?? (await obterToken())
        if (!mesmaSessao() || !token || token === registrado.current) return
        try {
          await registrarAparelho(token)
          if (mesmaSessao()) registrado.current = token
        } catch {
          // Tenta de novo na próxima volta ao primeiro plano.
        }
      })
    },
    [registrarAparelho],
  )

  const registrarSePermitido = useCallback(
    () =>
      lerPermissao()
        .then((atual) => (atual === 'concedida' ? registrar() : undefined))
        .catch(() => undefined),
    [lerPermissao, registrar],
  )

  // O esquecimento sai na hora, sem esperar nenhum registro (RN-029). Quem espera é o registro seguinte, para
  // o token esquecido ser o de quem saiu, e não o de quem entrou.
  const esquecer = useCallback(() => {
    const pedido = esquecerToken().catch(() => undefined)
    const limitado = comLimite(pedido)
    esquecimento.current = Promise.all([esquecimento.current, limitado])
    void limitado.then((demorou) => {
      if (!demorou) return
      // Passado o limite, o registro seguiu sem ele. Quando terminar, pode levar o token de quem estiver
      // dentro naquele momento: essa sessão é registrada de novo; sem ninguém dentro, nada acontece.
      void pedido.then(() => {
        registrado.current = null
        return registrarSePermitido()
      })
    })
  }, [registrarSePermitido])

  useEffect(() => {
    naoMostrarComAppAberto()
    lerPermissao()
      .then(prepararCanais)
      .catch(() => undefined)
    // Na tarefa recriada, o push que a criou volta como último toque; o link que chegou depois é mais novo.
    // O toque recebido enquanto isso é lido é mais novo que os dois.
    let tocouDepois = false
    ultimoToque()
      .then(async (id) => {
        const linkMaisNovo = id !== null && (await abriuPorLinkMaisNovo())
        if (tocouDepois) return
        if (linkMaisNovo) await esquecerUltimoToque()
        else guardarToque(id)
      })
      .catch(() => undefined)
    const pararTroca = aoTrocarToken((token) => void registrar(token))
    const pararToque = aoTocar((id) => {
      tocouDepois = true
      descartarLinkEmEspera()
      guardarToque(id)
    })
    // Com o app aberto, o push só atualiza o número e a caixa (RF-160).
    const pararChegada = aoChegarComAppAberto(() => {
      if (estadoAtual.current === 'DENTRO') atualizarNotificacoes(cliente)
    })
    return () => {
      pararTroca()
      pararToque()
      pararChegada()
    }
  }, [cliente, guardarToque, lerPermissao, registrar])

  // Saída, 401 (inclusive o da sessão guardada, na conferência da abertura) ou abertura sem token: os avisos
  // do app saem da bandeja e o token de push é apagado no provedor, para o próximo usuário do aparelho não
  // ver nem receber nada do anterior (RN-029, RNF-17).
  useEffect(() => {
    const anterior = estadoAnterior.current
    estadoAnterior.current = estado
    if (estado !== 'FORA') {
      limpouNaSaida.current = false
      return
    }
    // De "iniciando" direto para fora é a abertura sem token.
    const semSessao = anterior !== 'FORA' || aviso !== null
    if (!semSessao || limpouNaSaida.current) return
    limpouNaSaida.current = true
    retirarDaBandeja().catch(() => undefined)
    esquecer()
  }, [estado, aviso, esquecer])

  // Sem rede na saída, o apagamento do token não chega ao provedor: ele é refeito junto com o encerramento
  // pendente, e a bandeja é limpa de novo com o app aberto.
  useEffect(
    () =>
      aoRepetirEncerramento(() => {
        esquecer()
        // Em segundo plano a bandeja não é limpa aqui, e a limpeza não é dada por feita.
        if (AppState.currentState === 'background') return
        // Na abertura, a repetição já é a limpeza: a passagem para fora não a refaz.
        if (estadoAtual.current === 'INICIANDO') limpouNaSaida.current = true
        retirarDaBandeja().catch(() => undefined)
      }),
    [aoRepetirEncerramento, esquecer],
  )

  // Sessão confirmada (entrada ou abertura): registra com a permissão concedida. Fora dela, nada fica.
  useEffect(() => {
    if (estado === 'FORA') descartarToque()
    if (estado !== 'DENTRO') {
      registrado.current = null
      geracao.current += 1
      filaDoRegistro.current = criarFila()
      return
    }
    void registrarSePermitido()
  }, [estado, descartarToque, registrarSePermitido])

  // De volta ao primeiro plano: a permissão pode ter mudado nas configurações do celular.
  useEffect(() => {
    const assinatura = AppState.addEventListener('change', (situacao) => {
      if (situacao !== 'active' || estadoAtual.current !== 'DENTRO') return
      atualizarNotificacoes(cliente)
      lerPermissao()
        .then(async (atual) => {
          if (atual !== 'concedida') return
          await criarCanais()
          await registrar()
        })
        .catch(() => undefined)
    })
    return () => assinatura.remove()
  }, [cliente, lerPermissao, registrar])

  // A área logada abriu o toque: sai da espera, como o descartado.
  const atenderToque = descartarToque

  const pedir = useCallback(async () => {
    definirDecidida(true)
    const resposta = await pedirPermissao()
    await lerPermissao()
    if (resposta === 'concedida') await registrar()
  }, [lerPermissao, registrar])

  const valor = useMemo<Notificacoes>(
    () => ({
      permissao,
      cartaoVisivel: pushDisponivel() && permissao === 'pode_pedir' && !decididaNestaAbertura,
      dispensarCartao: () => definirDecidida(true),
      pedir,
      toqueEmEspera,
      atenderToque,
    }),
    [permissao, decididaNestaAbertura, pedir, toqueEmEspera, atenderToque],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useNotificacoes(): Notificacoes {
  const notificacoes = useContext(Contexto)
  if (!notificacoes) throw new Error('useNotificacoes precisa estar dentro de ProvedorDeNotificacoes')
  return notificacoes
}
