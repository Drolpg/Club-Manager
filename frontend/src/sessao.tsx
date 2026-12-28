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
import { acesso, type Usuario } from './api/acesso'
import { aoDuvidarDaPessoa, aoFimDaSessao, ApiError, prenderAPessoa, tokenDaSessao } from './api/client'
import { abrirCanalDaSessao, recarregarNoInicio, type AvisoDeSessao, type CanalDaSessao } from './entreAbas'
import { useEsquecerFormularios } from './saidaProtegida'
import {
  encerrarSeEstavaAberta,
  esquecerSinalDaSessao,
  marcarSessaoAberta,
  marcarSessaoEncerrada,
} from './sessaoEncerrada'

interface Sessao {
  /** `undefined` enquanto a sessão ainda está sendo consultada. */
  usuario: Usuario | null | undefined
  /** Por que a consulta não respondeu. Enquanto existe, `usuario` segue `undefined`: não se sabe quem é. */
  falhaDaConsulta: unknown
  consultarDeNovo: () => void
  googleClientId: string | null
  definirUsuario: (usuario: Usuario | null) => void
  /** A pessoa saiu porque quis: quem entrar depois não herda o endereço em que ela estava. */
  saiu: boolean
  /** A API disse que a sessão acabou, com a pessoa ainda na tela. */
  vencida: boolean
  /** Encerra a sessão na API. Se ela não confirmar, rejeita e a pessoa continua logada. */
  sair: () => Promise<void>
  /** Sobe a cada `recarregar`. Quem depende de dados do usuário (como as permissões) refaz a consulta. */
  versao: number
  /** Consulta a sessão de novo (`tem_cargo`, `admin`…). Se falhar, mantém o que já se sabe. */
  recarregar: () => Promise<void>
}

const Contexto = createContext<Sessao | null>(null)

/** Só a própria API diz que não há sessão. Rede fora, erro do servidor e recusa de proxy não provam nada. */
function semSessao(falha: unknown): boolean {
  return falha instanceof ApiError && falha.status === 401 && falha.code === 'NOT_AUTHENTICATED'
}

/** Quem está logado, com o cookie que vale para essa resposta. */
async function quemEsta(): Promise<{ usuario: Usuario | null; token: string }> {
  for (;;) {
    const antes = tokenDaSessao()
    let usuario: Usuario | null
    try {
      usuario = (await acesso.sessao()).usuario
    } catch (falha) {
      if (!semSessao(falha)) throw falha
      usuario = null
    }
    const token = tokenDaSessao()
    // Alguém entrou em outra aba com a pergunta a caminho: a resposta pode ser da pessoa anterior.
    if (!antes || antes === token) return { usuario, token }
  }
}

/** Entre uma conferência e outra ao voltar à aba, para quem alterna janelas sem parar. */
const INTERVALO_DA_CONFERENCIA_MS = 5_000
/** O navegador avisa a mesma volta duas vezes: a aba ficou visível, e a janela ganhou o foco. */
const MESMA_VOLTA_MS = 500

export function ProvedorDeSessao({ children }: { children: ReactNode }) {
  const [usuario, definirUsuario] = useState<Usuario | null | undefined>(undefined)
  const [saiu, definirSaiu] = useState(false)
  const [vencida, definirVencida] = useState(false)
  const [googleClientId, definirGoogleClientId] = useState<string | null>(null)
  const [versao, definirVersao] = useState(0)
  const [falhaDaConsulta, definirFalhaDaConsulta] = useState<unknown>(null)
  const [tentativa, definirTentativa] = useState(0)
  // Sobe a cada entrada, saída ou consulta: a resposta de uma consulta anterior a elas já não vale.
  const vez = useRef(0)
  const esquecerFormularios = useEsquecerFormularios()
  // O mesmo que está na tela, para quem pergunta fora do desenho dela.
  const pessoa = useRef<Usuario | null | undefined>(undefined)
  const acabou = useRef(false)
  const recomecando = useRef(false)
  const conferencia = useRef<Promise<boolean> | null>(null)
  const canal = useRef<CanalDaSessao | null>(null)

  const conhecer = useCallback((nova: Usuario | null, token = tokenDaSessao()) => {
    pessoa.current = nova
    prenderAPessoa(nova && token)
    if (nova) marcarSessaoAberta()
    definirUsuario(nova)
  }, [])

  const marcarVencida = useCallback((agora: boolean) => {
    acabou.current = agora
    definirVencida(agora)
  }, [])

  useEffect(() => aoFimDaSessao(() => marcarVencida(true)), [marcarVencida])

  /** A sessão é de outra pessoa, ou de ninguém: o que está na tela some já, e o site abre de novo. */
  const recomecar = useCallback(() => {
    if (recomecando.current) return
    recomecando.current = true
    vez.current += 1
    esquecerFormularios()
    definirUsuario(undefined)
    recarregarNoInicio()
  }, [esquecerFormularios])

  /**
   * Pergunta à API se a pessoa da tela ainda é a da sessão. Rejeita se não houver resposta: a queda não diz que
   * ninguém está logado. A sessão que já se sabia vencida continua à espera de "Entrar de novo".
   */
  const conferir = useCallback((): Promise<boolean> => {
    if (recomecando.current) return Promise.resolve(false)
    conferencia.current ??= (async () => {
      const antes = pessoa.current
      const jaVencida = acabou.current
      const esta = vez.current
      try {
        const { usuario: agora, token } = await quemEsta()
        // Entrou ou saiu alguém nesta própria aba enquanto isso: vale o que ela já mostra.
        if (esta !== vez.current) return !recomecando.current && pessoa.current?.id === antes?.id
        if (agora?.id === antes?.id || (!agora && jaVencida)) {
          if (antes) prenderAPessoa(token)
          if (agora && acabou.current) marcarVencida(false)
          return true
        }
        // Não havia ninguém: não há o que esconder. Só a tela de entrar deixa de fazer sentido.
        if (!antes && window.location.pathname !== '/entrar') {
          conhecer(agora, token)
          return true
        }
        if (antes && !agora) marcarSessaoEncerrada()
        recomecar()
        return false
      } finally {
        conferencia.current = null
      }
    })()
    return conferencia.current
  }, [conhecer, marcarVencida, recomecar])

  useEffect(() => {
    const parar = aoDuvidarDaPessoa(conferir)
    return () => {
      parar()
      prenderAPessoa(null)
    }
  }, [conferir])

  useEffect(() => {
    let ativo = true
    vez.current += 1
    const esta = vez.current
    const vale = () => ativo && esta === vez.current
    // Consultar a sessão também faz a API entregar o cookie CSRF usado nas escritas.
    quemEsta()
      .then(({ usuario: lido, token }) => {
        if (!vale()) return
        if (!lido) encerrarSeEstavaAberta()
        conhecer(lido, token)
      })
      .catch((falha: unknown) => vale() && definirFalhaDaConsulta(falha))
    acesso
      .configuracao()
      .then((configuracao) => ativo && definirGoogleClientId(configuracao.google_client_id))
      .catch(() => undefined)
    return () => {
      ativo = false
    }
  }, [tentativa, conhecer])

  const consultarDeNovo = useCallback(() => {
    definirFalhaDaConsulta(null)
    definirTentativa((atual) => atual + 1)
  }, [])

  useEffect(() => {
    // Sem resposta, vale o que está na tela: a volta seguinte ou a rede de volta conferem de novo, e um envio
    // com o cookie trocado espera a conferência.
    const conferirCalado = () => void conferir().catch(() => undefined)

    function aoOuvir(aviso: AvisoDeSessao) {
      if (aviso === 'saiu') esquecerSinalDaSessao()
      if (pessoa.current === undefined) consultarDeNovo()
      else if (aviso === 'entrou') conferirCalado()
      else if (pessoa.current) recomecar()
    }

    let ultima = -Infinity
    let agendada: ReturnType<typeof setTimeout> | undefined
    function aoVoltar() {
      if (document.visibilityState !== 'visible' || pessoa.current === undefined || agendada) return
      const passou = performance.now() - ultima
      if (passou < MESMA_VOLTA_MS) return
      if (passou >= INTERVALO_DA_CONFERENCIA_MS) {
        ultima = performance.now()
        conferirCalado()
        return
      }
      agendada = setTimeout(() => {
        agendada = undefined
        aoVoltar()
      }, INTERVALO_DA_CONFERENCIA_MS - passou)
    }

    const aberto = abrirCanalDaSessao(aoOuvir)
    canal.current = aberto
    document.addEventListener('visibilitychange', aoVoltar)
    window.addEventListener('focus', aoVoltar)
    window.addEventListener('online', aoVoltar)
    return () => {
      clearTimeout(agendada)
      aberto.fechar()
      document.removeEventListener('visibilitychange', aoVoltar)
      window.removeEventListener('focus', aoVoltar)
      window.removeEventListener('online', aoVoltar)
    }
  }, [conferir, consultarDeNovo, recomecar])

  const entrou = useCallback(
    (novo: Usuario | null) => {
      vez.current += 1
      definirFalhaDaConsulta(null)
      conhecer(novo)
      definirSaiu(false)
      marcarVencida(false)
      definirVersao((atual) => atual + 1)
      if (novo) canal.current?.avisar('entrou')
    },
    [conhecer, marcarVencida],
  )

  const sair = useCallback(async () => {
    try {
      await acesso.sair()
    } catch (falha) {
      // A sessão já tinha acabado. No resto, o cookie pode seguir valendo: a tela não pode dizer que saiu.
      if (!semSessao(falha)) throw falha
    }
    vez.current += 1
    esquecerSinalDaSessao()
    conhecer(null)
    definirSaiu(true)
    canal.current?.avisar('saiu')
  }, [conhecer])

  const recarregar = useCallback(async () => {
    vez.current += 1
    const esta = vez.current
    try {
      const { usuario: lido, token } = await quemEsta()
      if (esta !== vez.current) return
      if (lido && pessoa.current && lido.id !== pessoa.current.id) {
        recomecar()
        return
      }
      // Sessão que acabou no meio do caminho: quem decide é o `Protegida`, que manda para a tela de entrar.
      conhecer(lido, token)
      definirVersao((atual) => atual + 1)
    } catch {
      // Sem resposta, vale o que já está na tela; a próxima ação tenta de novo.
    }
  }, [conhecer, recomecar])

  const valor = useMemo(
    () => ({
      usuario,
      falhaDaConsulta,
      consultarDeNovo,
      googleClientId,
      definirUsuario: entrou,
      saiu,
      vencida,
      sair,
      versao,
      recarregar,
    }),
    [
      usuario,
      falhaDaConsulta,
      consultarDeNovo,
      googleClientId,
      entrou,
      saiu,
      vencida,
      sair,
      versao,
      recarregar,
    ],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useSessao(): Sessao {
  const sessao = useContext(Contexto)
  if (!sessao) throw new Error('useSessao precisa estar dentro de ProvedorDeSessao')
  return sessao
}
