import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { useBlocker } from 'react-router'
import { Botao, Modal } from './ui'

// oxlint-disable-next-line react/only-export-components
export const PERGUNTA_DO_DESCARTE = {
  rotulo: 'Descartar',
  texto: 'Descartar o que você preencheu? Ainda não foi enviado e vai se perder.',
}

interface Formulario {
  perde: () => boolean
  esquecer: () => void
}

/** Os formulários à vista, com a resposta de agora de cada um. */
class Formularios {
  private readonly lista = new Set<Formulario>()

  incluir(formulario: Formulario): () => void {
    this.lista.add(formulario)
    return () => {
      this.lista.delete(formulario)
    }
  }

  haOQuePerder = () => [...this.lista].some((formulario) => formulario.perde())
  esquecer = () => this.lista.forEach((formulario) => formulario.esquecer())
}

const Contexto = createContext<Formularios | null>(null)

/** Quanto o navegador leva para avisar que vai baixar um arquivo como se fosse sair da página. */
const TEMPO_DO_DOWNLOAD_MS = 1000

/**
 * Pergunta antes de sair de uma página com formulário preenchido: por link do site, pelo "voltar" do
 * navegador e ao fechar ou recarregar a aba, em que a pergunta é a do próprio navegador. Trocar só o filtro
 * não pergunta: a página é a mesma. Quem sai da conta não passa por aqui, porque os formulários já saíram da tela.
 */
export function SaidaProtegida({ children }: { children: ReactNode }) {
  const [formularios] = useState(() => new Formularios())
  const bloqueio = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation }) =>
        currentLocation.pathname !== nextLocation.pathname && formularios.haOQuePerder(),
      [formularios],
    ),
  )

  useEffect(() => {
    let ultimoDownload = -Infinity
    const aoClicar = (evento: MouseEvent) => {
      const link = evento.target instanceof Element ? evento.target.closest('a') : null
      if (link?.getAttribute('href')?.startsWith('/api/')) ultimoDownload = performance.now()
    }
    const aoFechar = (evento: BeforeUnloadEvent) => {
      if (performance.now() - ultimoDownload < TEMPO_DO_DOWNLOAD_MS) return
      if (formularios.haOQuePerder()) evento.preventDefault()
    }
    document.addEventListener('click', aoClicar, true)
    window.addEventListener('beforeunload', aoFechar)
    // A página guardada pelo navegador é recarregada ao voltar, e essa recarga não pode perguntar de novo.
    window.addEventListener('pagehide', formularios.esquecer)
    return () => {
      document.removeEventListener('click', aoClicar, true)
      window.removeEventListener('beforeunload', aoFechar)
      window.removeEventListener('pagehide', formularios.esquecer)
    }
  }, [formularios])

  const ficar = () => bloqueio.reset?.()
  return (
    <Contexto.Provider value={formularios}>
      {children}
      <Modal aberto={bloqueio.state === 'blocked'} titulo={PERGUNTA_DO_DESCARTE.rotulo} aoFechar={ficar}>
        <p>{PERGUNTA_DO_DESCARTE.texto}</p>
        <div className="grupo-botoes">
          <Botao variante="perigo" onClick={() => bloqueio.proceed?.()}>
            {PERGUNTA_DO_DESCARTE.rotulo}
          </Botao>
          <Botao onClick={ficar}>Cancelar</Botao>
        </div>
      </Modal>
    </Contexto.Provider>
  )
}

/** Para sair sem perguntar, quando outra pessoa entra: o que a primeira digitou não pode ficar. */
// oxlint-disable-next-line react/only-export-components
export function useEsquecerFormularios(): () => void {
  const formularios = useContext(Contexto)
  return useCallback(() => formularios?.esquecer(), [formularios])
}

/** Se há algum formulário preenchido na tela, por tecla ou por botão. */
// oxlint-disable-next-line react/only-export-components
export function useHaOQuePerder(): () => boolean {
  const formularios = useContext(Contexto)
  return useCallback(() => formularios?.haOQuePerder() ?? false, [formularios])
}

/**
 * Protege um formulário. Intacto, em envio ou já enviado não tem o que perder. Com `aberto` falso, o que se
 * preencheu foi abandonado de propósito.
 */
// oxlint-disable-next-line react/only-export-components
export function useProtecao(enviando = false, aberto = true) {
  const formularios = useContext(Contexto)
  const preenchido = useRef(false)
  const emEnvio = useRef(enviando)

  useEffect(() => {
    emEnvio.current = enviando
  }, [enviando])
  useEffect(() => {
    if (!aberto) preenchido.current = false
  }, [aberto])

  const temOQuePerder = useCallback(() => preenchido.current && !emEnvio.current, [])
  /** O envio deu certo, ou a pessoa desistiu dele. */
  const terminou = useCallback(() => {
    preenchido.current = false
  }, [])
  /** Ponha no `onChange` do formulário. Buscar dentro dele não preenche nada. */
  const aoPreencher = useCallback((evento: FormEvent) => {
    if (evento.target instanceof HTMLInputElement && evento.target.type === 'search') return
    preenchido.current = true
  }, [])
  /** Para a mudança feita por botão, que não dispara o `onChange`: tirar um item, por exemplo. */
  const mexeu = useCallback(() => {
    preenchido.current = true
  }, [])
  const aoEnviar = useCallback((agora: boolean) => {
    emEnvio.current = agora
  }, [])

  useEffect(
    () => formularios?.incluir({ perde: temOQuePerder, esquecer: terminou }),
    [formularios, temOQuePerder, terminou],
  )
  return { aoPreencher, mexeu, aoEnviar, terminou, temOQuePerder }
}
