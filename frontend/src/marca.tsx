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
  type EstiloDoClube,
  type MarcaConfiguracao,
  type TemaDaMarca,
} from './api/marca'
import { useOrdemDasRespostas } from './useOrdemDasRespostas'

const CHAVE_TEMA_LOCAL = 'cm_tema'

function temaValido(valor: string | null): valor is TemaDaMarca {
  return valor === 'claro' || valor === 'escuro' || valor === 'neutro'
}

/** O que a pessoa escolheu neste aparelho. Com `estiloId`, o tema é o fundo do estilo. */
interface Escolha {
  tema: TemaDaMarca
  estiloId: string | null
}

const ESTILO_GUARDADO = /^estilo:([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}):(claro|escuro)$/

/** Um tema fica guardado pelo nome; um estilo, como `estilo:<id>:<fundo>`. O resto vale como sem escolha. */
function lerEscolhaLocal(): Escolha | null {
  try {
    const salvo = localStorage.getItem(CHAVE_TEMA_LOCAL)
    if (temaValido(salvo)) return { tema: salvo, estiloId: null }
    const partes = ESTILO_GUARDADO.exec(salvo ?? '')
    return partes && { tema: partes[2] as TemaDaMarca, estiloId: partes[1] }
  } catch {
    return null
  }
}

function gravarEscolhaLocal({ tema, estiloId }: Escolha): void {
  try {
    localStorage.setItem(CHAVE_TEMA_LOCAL, estiloId ? `estilo:${estiloId}:${tema}` : tema)
  } catch {
    // Armazenamento indisponível não impede a troca em memória.
  }
}

/** O clube pode ter mudado o fundo do estilo: a escolha acompanha, porque é ele que vale sem a marca lida. */
function acompanharFundo(escolha: Escolha | null, estilos: readonly EstiloDoClube[] | null): Escolha | null {
  const estilo = estilos?.find((item) => item.id === escolha?.estiloId)
  return estilo && estilo.base !== escolha?.tema ? { tema: estilo.base, estiloId: estilo.id } : escolha
}

/** Sem a lista, por falha ou por uma API anterior, não se sabe se um estilo foi desativado. */
const listaDeEstilos = ({ estilos }: MarcaConfiguracao) => (Array.isArray(estilos) ? estilos : null)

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
  /** Um dos três temas. Com um estilo em uso, é o fundo dele. */
  temaAtual: TemaDaMarca
  alterarTemaLocal: (tema: TemaDaMarca) => void
  /** Os estilos ativos do clube, na ordem do seletor. */
  estilos: readonly EstiloDoClube[]
  estiloAtual: EstiloDoClube | null
  escolherEstilo: (estilo: EstiloDoClube) => void
  /**
   * A marca foi lida, e o estilo escolhido não está mais na lista. A escolha só é trocada pelo fundo dele
   * quando a pessoa é avisada: até lá, uma reativação a devolve.
   */
  estiloDesativado: boolean
  /** Lê a marca de novo, ou aplica a dada. Diz se a tela ficou com a marca nova. */
  recarregarMarca: (novaMarca?: MarcaConfiguracao) => Promise<boolean>
}

const Contexto = createContext<ContextoDeMarca | null>(null)

export function ProvedorDeMarca({ children }: { children: ReactNode }) {
  const [marca, definirMarca] = useState<MarcaConfiguracao>(MARCA_PADRAO_NEUTRA)
  const [lida, definirLida] = useState(false)
  const [falhaDaLeitura, definirFalhaDaLeitura] = useState<unknown>(null)
  const [tentativa, definirTentativa] = useState(0)
  const [escolha, definirEscolha] = useState<Escolha | null>(() => lerEscolhaLocal())
  const pedir = useOrdemDasRespostas()

  const receber = useCallback((dados: MarcaConfiguracao) => {
    definirMarca(dados)
    definirLida(true)
    definirEscolha((atual) => acompanharFundo(atual, listaDeEstilos(dados)))
  }, [])

  useEffect(() => {
    let ativo = true
    const ehAtual = pedir()
    marcaApi
      .obter()
      .then((dados) => {
        if (ativo && ehAtual()) receber(dados)
      })
      // As telas seguem com a neutra; só a de personalização precisa saber.
      .catch((falha: unknown) => ativo && definirFalhaDaLeitura(falha))
    return () => {
      ativo = false
    }
  }, [tentativa, pedir, receber])

  const lerDeNovo = useCallback(() => {
    definirFalhaDaLeitura(null)
    definirTentativa((atual) => atual + 1)
  }, [])

  const estilos = listaDeEstilos(marca)
  const estiloId = escolha?.estiloId ?? null
  const estiloAtual = estilos?.find((estilo) => estilo.id === estiloId) ?? null
  const estiloDesativado = lida && estiloId !== null && estilos !== null && !estiloAtual
  const temaAtual: TemaDaMarca = estiloAtual?.base ?? escolha?.tema ?? marca.tema_padrao

  useLayoutEffect(() => {
    // A cor que uma API antiga ainda não manda vem do mesmo tema: a do `:root` é a do claro.
    const cores = estiloAtual?.tokens ?? marca.temas[temaAtual]
    const tokens = { ...MARCA_PADRAO_NEUTRA.temas[temaAtual], ...cores }
    const raiz = document.documentElement
    for (const [chave, valor] of Object.entries(tokens)) {
      raiz.style.setProperty(chave, valor)
    }
    // O destaque é escuro nos três temas: a cor do clube nele é a calibrada para o escuro. O do neutro não
    // leva a cor do clube.
    const doClube =
      temaAtual === 'neutro'
        ? tokens['--destaque-acao']
        : (marca.temas.escuro?.['--marca-texto-destaque'] ?? tokens['--destaque-acao'])
    raiz.style.setProperty('--marca-no-destaque', estiloAtual?.marca_no_destaque ?? doClube)
    raiz.dataset.tema = temaAtual
    document.title = marca.nome_do_clube || MARCA_PADRAO_NEUTRA.nome_do_clube
    atualizarIcones(marca.escudo_url)
  }, [marca, temaAtual, estiloAtual])

  const escolher = useCallback((nova: Escolha) => {
    gravarEscolhaLocal(nova)
    definirEscolha(nova)
  }, [])
  const alterarTemaLocal = useCallback(
    (tema: TemaDaMarca) => escolher({ tema, estiloId: null }),
    [escolher],
  )
  const escolherEstilo = useCallback(
    (estilo: EstiloDoClube) => escolher({ tema: estilo.base, estiloId: estilo.id }),
    [escolher],
  )

  // Relido na hora: outra aba pode ter escolhido outra coisa depois.
  useEffect(() => {
    const guardada = lerEscolhaLocal()
    const acertada = acompanharFundo(guardada, estilos)
    if (acertada && acertada !== guardada) gravarEscolhaLocal(acertada)
  }, [estilos])

  const recarregarMarca = useCallback(
    async (novaMarca?: MarcaConfiguracao) => {
      const ehAtual = pedir()
      try {
        const dados = novaMarca ?? (await marcaApi.obter())
        if (ehAtual()) receber(dados)
        return true
      } catch {
        // Mantém a configuração atual se a atualização falhar.
        return false
      }
    },
    [pedir, receber],
  )

  const valor = useMemo(
    () => ({
      marca,
      lida,
      falhaDaLeitura,
      lerDeNovo,
      temaAtual,
      alterarTemaLocal,
      estilos: estilos ?? [],
      estiloAtual,
      escolherEstilo,
      estiloDesativado,
      recarregarMarca,
    }),
    [
      marca,
      lida,
      falhaDaLeitura,
      lerDeNovo,
      temaAtual,
      alterarTemaLocal,
      estilos,
      estiloAtual,
      escolherEstilo,
      estiloDesativado,
      recarregarMarca,
    ],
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
