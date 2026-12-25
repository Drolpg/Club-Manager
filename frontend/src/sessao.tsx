import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { acesso, type Usuario } from './api/acesso'
import { aoFimDaSessao, ApiError } from './api/client'

interface Sessao {
  /** `undefined` enquanto a sessão ainda está sendo consultada. */
  usuario: Usuario | null | undefined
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

export function ProvedorDeSessao({ children }: { children: ReactNode }) {
  const [usuario, definirUsuario] = useState<Usuario | null | undefined>(undefined)
  const [saiu, definirSaiu] = useState(false)
  const [vencida, definirVencida] = useState(false)
  const [googleClientId, definirGoogleClientId] = useState<string | null>(null)
  const [versao, definirVersao] = useState(0)

  useEffect(() => aoFimDaSessao(() => definirVencida(true)), [])

  useEffect(() => {
    let ativo = true
    // Consultar a sessão também faz a API entregar o cookie CSRF usado nas escritas.
    acesso
      .sessao()
      .then((sessao) => ativo && definirUsuario(sessao.usuario))
      .catch(() => ativo && definirUsuario(null))
    acesso
      .configuracao()
      .then((configuracao) => ativo && definirGoogleClientId(configuracao.google_client_id))
      .catch(() => undefined)
    return () => {
      ativo = false
    }
  }, [])

  const entrou = useCallback((novo: Usuario | null) => {
    definirUsuario(novo)
    definirSaiu(false)
    definirVencida(false)
    definirVersao((atual) => atual + 1)
  }, [])

  const sair = useCallback(async () => {
    try {
      await acesso.sair()
    } catch (falha) {
      // 401: a sessão já tinha acabado. No resto, o cookie pode seguir valendo: a tela não pode dizer que saiu.
      if (!(falha instanceof ApiError && falha.status === 401)) throw falha
    }
    definirUsuario(null)
    definirSaiu(true)
  }, [])

  const recarregar = useCallback(async () => {
    try {
      const sessao = await acesso.sessao()
      // Sessão que acabou no meio do caminho: quem decide é o `Protegida`, que manda para a tela de entrar.
      definirUsuario(sessao.usuario)
      definirVersao((atual) => atual + 1)
    } catch {
      // Sem resposta, vale o que já está na tela; a próxima ação tenta de novo.
    }
  }, [])

  const valor = useMemo(
    () => ({ usuario, googleClientId, definirUsuario: entrou, saiu, vencida, sair, versao, recarregar }),
    [usuario, googleClientId, entrou, saiu, vencida, sair, versao, recarregar],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useSessao(): Sessao {
  const sessao = useContext(Contexto)
  if (!sessao) throw new Error('useSessao precisa estar dentro de ProvedorDeSessao')
  return sessao
}
