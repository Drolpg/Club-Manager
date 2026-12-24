import { useEffect, useRef, useState } from 'react'
import { recusouOPedido } from './api/client'
import { Alerta } from './componentes'
import { mensagemDoErro } from './mensagens'

/** `vez` distingue cada abertura: a mesma ação reaberta é outro formulário. */
interface AcaoAberta<A extends string> {
  acao: A
  vez: number
}

interface Aviso {
  numero: number
  texto: string
  variante: 'ok' | 'erro'
  podeTerSidoGravada: boolean
}

/**
 * O formulário de ação aberto num quadro de ações. A resposta de um envio só fecha o formulário que o mandou;
 * se ele já não está na tela, um aviso diz de qual ação é a resposta. `buscarDetalhe` traz o estado atual e
 * diz se conseguiu.
 */
export function useAcaoAberta<A extends string>(
  rotulos: Record<A, string>,
  buscarDetalhe: () => Promise<boolean>,
) {
  const [aberta, definirAberta] = useState<AcaoAberta<A> | null>(null)
  const [avisos, definirAvisos] = useState<Aviso[]>([])
  const ultimaVez = useRef(0)
  const ultimoAviso = useRef(0)

  function abrir(acao: A) {
    if (aberta?.acao === acao) return
    ultimaVez.current += 1
    definirAberta({ acao, vez: ultimaVez.current })
    definirAvisos((atuais) => atuais.filter((aviso) => aviso.podeTerSidoGravada))
  }

  function avisar(aviso: Omit<Aviso, 'numero'>) {
    ultimoAviso.current += 1
    const numero = ultimoAviso.current
    definirAvisos((atuais) => [...atuais, { ...aviso, numero }])
  }

  /** O aviso de que a ação pode ter sido gravada só sai com uma recarga pedida depois dele que deu certo. */
  async function recarregar() {
    const anteriores = ultimoAviso.current
    if (!(await buscarDetalhe())) return
    definirAvisos((atuais) =>
      atuais.filter((aviso) => !aviso.podeTerSidoGravada || aviso.numero > anteriores),
    )
  }

  function concluir({ acao, vez }: AcaoAberta<A>, naTela: boolean) {
    definirAberta((atual) => (atual?.vez === vez ? null : atual))
    if (naTela) return
    avisar({ texto: `A ação "${rotulos[acao]}" foi concluída.`, variante: 'ok', podeTerSidoGravada: false })
  }

  function falharForaDaTela({ acao }: AcaoAberta<A>, falha: unknown) {
    const recusada = recusouOPedido(falha)
    // Pedida antes do aviso: a recarga que nasce com ele não o tira, ou ele sumiria sem ser lido.
    if (!recusada) void recarregar()
    avisar({
      texto: recusada
        ? `A ação "${rotulos[acao]}" não foi concluída. ${mensagemDoErro(falha)}`
        : `A ação "${rotulos[acao]}" ficou sem resposta e pode ter sido gravada. ` +
          'Confira a situação antes de repetir.',
      variante: 'erro',
      podeTerSidoGravada: !recusada,
    })
  }

  return {
    aberta,
    avisos: avisos.map(({ numero, texto, variante }) => (
      <Alerta key={numero} variante={variante}>
        {texto}
      </Alerta>
    )),
    abrir,
    fechar: () => definirAberta(null),
    concluir,
    falharForaDaTela,
    recarregar,
  }
}

/**
 * Diz se o formulário ainda está na tela quando a resposta chega. Se a pessoa já o fechou ou abriu outro,
 * quem conta como o envio terminou é o quadro das ações.
 */
export function useNaTela() {
  const naTela = useRef(true)
  useEffect(() => {
    naTela.current = true
    return () => {
      naTela.current = false
    }
  }, [])
  return naTela
}
