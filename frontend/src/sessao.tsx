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
import { aoFimDaSessao, ApiError } from './api/client'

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

/** Só a própria API diz que não há sessão. Rede fora, erro do servidor e recusa de um proxy não provam nada. */
function semSessao(falha: unknown): boolean {
  return falha instanceof ApiError && falha.status === 401 && falha.code === 'NOT_AUTHENTICATED'
}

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

  useEffect(() => aoFimDaSessao(() => definirVencida(true)), [])

  useEffect(() => {
    let ativo = true
    vez.current += 1
    const esta = vez.current
    const vale = () => ativo && esta === vez.current
    // Consultar a sessão também faz a API entregar o cookie CSRF usado nas escritas.
    acesso
      .sessao()
      .then((sessao) => vale() && definirUsuario(sessao.usuario))
      .catch((falha: unknown) => {
        if (!vale()) return
        if (semSessao(falha)) definirUsuario(null)
        else definirFalhaDaConsulta(falha)
      })
    acesso
      .configuracao()
      .then((configuracao) => ativo && definirGoogleClientId(configuracao.google_client_id))
      .catch(() => undefined)
    return () => {
      ativo = false
    }
  }, [tentativa])

  const consultarDeNovo = useCallback(() => {
    definirFalhaDaConsulta(null)
    definirTentativa((atual) => atual + 1)
  }, [])

  const entrou = useCallback((novo: Usuario | null) => {
    vez.current += 1
    definirFalhaDaConsulta(null)
    definirUsuario(novo)
    definirSaiu(false)
    definirVencida(false)
    definirVersao((atual) => atual + 1)
  }, [])

  const sair = useCallback(async () => {
    try {
      await acesso.sair()
    } catch (falha) {
      // A sessão já tinha acabado. No resto, o cookie pode seguir valendo: a tela não pode dizer que saiu.
      if (!semSessao(falha)) throw falha
    }
    vez.current += 1
    definirUsuario(null)
    definirSaiu(true)
  }, [])

  const recarregar = useCallback(async () => {
    vez.current += 1
    const esta = vez.current
    try {
      const sessao = await acesso.sessao()
      if (esta !== vez.current) return
      // Sessão que acabou no meio do caminho: quem decide é o `Protegida`, que manda para a tela de entrar.
      definirUsuario(sessao.usuario)
      definirVersao((atual) => atual + 1)
    } catch {
      // Sem resposta, vale o que já está na tela; a próxima ação tenta de novo.
    }
  }, [])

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
