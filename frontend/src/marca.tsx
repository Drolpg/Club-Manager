import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  MARCA_PADRAO_NEUTRA,
  marcaApi,
  type MarcaConfiguracao,
  type TemaDaMarca,
} from './api/marca'

const CHAVE_TEMA_LOCAL = 'cm_tema'

function temaValido(valor: string | null): valor is TemaDaMarca {
  return valor === 'claro' || valor === 'escuro' || valor === 'neutro'
}

function lerTemaLocal(): TemaDaMarca | null {
  try {
    const salvo = localStorage.getItem(CHAVE_TEMA_LOCAL)
    return temaValido(salvo) ? salvo : null
  } catch {
    return null
  }
}

function gravarTemaLocal(tema: TemaDaMarca): void {
  try {
    localStorage.setItem(CHAVE_TEMA_LOCAL, tema)
  } catch {
    // Armazenamento indisponível não impede a troca em memória.
  }
}

// Os mesmos do index.html, que valem antes de a marca chegar.
const ICONES_PADRAO = { icon: '/icone.svg', 'apple-touch-icon': '/icone-toque.png' }

function atualizarIcones(escudoUrl: string | null): void {
  for (const [relacao, padrao] of Object.entries(ICONES_PADRAO)) {
    const endereco = escudoUrl ?? padrao
    const existente = document.querySelector<HTMLLinkElement>(`link[rel="${relacao}"]`)
    // Regravar o mesmo endereço, numa troca de tema, faria o navegador buscar o ícone de novo.
    if (existente?.getAttribute('href') === endereco) continue
    const link = existente ?? document.createElement('link')
    link.rel = relacao
    link.href = endereco
    if (!existente) document.head.appendChild(link)
  }
}

interface ContextoDeMarca {
  marca: MarcaConfiguracao
  /** Falso enquanto `marca` é só a neutra que preenche a espera, e não a do clube. */
  lida: boolean
  falhaDaLeitura: unknown
  lerDeNovo: () => void
  temaAtual: TemaDaMarca
  alterarTemaLocal: (tema: TemaDaMarca) => void
  recarregarMarca: (novaMarca?: MarcaConfiguracao) => Promise<void>
}

const Contexto = createContext<ContextoDeMarca | null>(null)

export function ProvedorDeMarca({ children }: { children: ReactNode }) {
  const [marca, definirMarca] = useState<MarcaConfiguracao>(MARCA_PADRAO_NEUTRA)
  const [lida, definirLida] = useState(false)
  const [falhaDaLeitura, definirFalhaDaLeitura] = useState<unknown>(null)
  const [tentativa, definirTentativa] = useState(0)
  const [temaLocal, definirTemaLocal] = useState<TemaDaMarca | null>(() => lerTemaLocal())

  useEffect(() => {
    let ativo = true
    marcaApi
      .obter()
      .then((dados) => {
        if (!ativo) return
        definirMarca(dados)
        definirLida(true)
      })
      // As telas seguem com a neutra; só a de personalização precisa saber.
      .catch((falha: unknown) => ativo && definirFalhaDaLeitura(falha))
    return () => {
      ativo = false
    }
  }, [tentativa])

  const lerDeNovo = useCallback(() => {
    definirFalhaDaLeitura(null)
    definirTentativa((atual) => atual + 1)
  }, [])

  const temaAtual: TemaDaMarca = temaLocal ?? marca.tema_padrao

  useLayoutEffect(() => {
    // A cor que uma API antiga ainda não manda vem do mesmo tema: a do `:root` é a do claro.
    const tokens = { ...MARCA_PADRAO_NEUTRA.temas[temaAtual], ...marca.temas[temaAtual] }
    const raiz = document.documentElement
    for (const [chave, valor] of Object.entries(tokens)) {
      raiz.style.setProperty(chave, valor)
    }
    // O destaque é escuro nos três temas: a cor do clube nele é a calibrada para o escuro. O do neutro não
    // leva a cor do clube.
    const noDestaque =
      temaAtual === 'neutro'
        ? tokens['--destaque-acao']
        : (marca.temas.escuro?.['--marca-texto-destaque'] ?? tokens['--destaque-acao'])
    raiz.style.setProperty('--marca-no-destaque', noDestaque)
    raiz.dataset.tema = temaAtual
    document.title = marca.nome_do_clube || MARCA_PADRAO_NEUTRA.nome_do_clube
    atualizarIcones(marca.escudo_url)
  }, [marca, temaAtual])

  const alterarTemaLocal = useCallback((tema: TemaDaMarca) => {
    gravarTemaLocal(tema)
    definirTemaLocal(tema)
  }, [])

  const recarregarMarca = useCallback(async (novaMarca?: MarcaConfiguracao) => {
    if (novaMarca) {
      definirMarca(novaMarca)
      return
    }
    try {
      const dados = await marcaApi.obter()
      definirMarca(dados)
    } catch {
      // Mantém a configuração atual se a atualização falhar.
    }
  }, [])

  const valor = useMemo(
    () => ({ marca, lida, falhaDaLeitura, lerDeNovo, temaAtual, alterarTemaLocal, recarregarMarca }),
    [marca, lida, falhaDaLeitura, lerDeNovo, temaAtual, alterarTemaLocal, recarregarMarca],
  )

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useMarca(): ContextoDeMarca {
  const contexto = useContext(Contexto)
  if (!contexto) throw new Error('useMarca precisa estar dentro de ProvedorDeMarca')
  return contexto
}

// oxlint-disable-next-line react/only-export-components
export function useMarcaOpcional(): ContextoDeMarca | null {
  return useContext(Contexto)
}
