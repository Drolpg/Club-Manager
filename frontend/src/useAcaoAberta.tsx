import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ApiError, recusouOPedido } from './api/client'
import { Alerta } from './componentes'
import { mensagemDoErro } from './mensagens'
import { useDescarte } from './useDescarte'

/** `vez` distingue cada abertura: a mesma ação reaberta é outro formulário. */
interface AcaoAberta<A extends string> {
  acao: A
  vez: number
}

interface Aviso {
  numero: number
  texto: string
  variante: 'ok' | 'erro'
  /** Manda conferir a situação: não sai ao abrir outra ação, só com uma recarga pedida depois dele. */
  pedeConferencia: boolean
}

/**
 * A falha de uma ação. Sem chave de envio, o que não é recusa da API (queda, 5xx, resposta do proxy) não prova
 * nada: a ação pode ter sido feita. Nas rotas com chave, repetir é seguro, e a falha segue como veio.
 */
export function falhaDaAcao(falha: unknown): unknown {
  if (!(falha instanceof ApiError) || falha.comChave || recusouOPedido(falha)) return falha
  // Sem o status: o 403 de um proxy, por exemplo, passaria por recusa da API.
  return new ApiError(0, 'ACAO_SEM_RESPOSTA', falha.message)
}

export function ficouSemResposta(falha: unknown): boolean {
  return falha instanceof ApiError && falha.code === 'ACAO_SEM_RESPOSTA'
}

/**
 * O navegador pode reenviar sozinho um pedido que caiu: o primeiro grava, e o segundo é recusado pela situação
 * que o primeiro deixou. Por isso 409 e 422 não provam que a ação falhou, e a queda sem chave também não.
 */
export function podeJaTerSidoFeita(falha: unknown): boolean {
  if (ficouSemResposta(falha)) return true
  return recusouOPedido(falha) && falha instanceof ApiError && (falha.status === 409 || falha.status === 422)
}

const DESATUALIZADOS = ['PAGAMENTO_DESATUALIZADO', 'QUESTIONAMENTO_DESATUALIZADO', 'PRESTACAO_DESATUALIZADA']

/** O que a pessoa conferiu já não é o atual: a decisão não pode ser repetida sem ler o novo. */
export function leuOutro(falha: unknown): boolean {
  return falha instanceof ApiError && DESATUALIZADOS.includes(falha.code)
}

function textoDaFalha(acao: string, falha: unknown): string {
  if (!recusouOPedido(falha)) {
    return (
      `A ação "${acao}" ficou sem resposta e pode ter sido gravada. ` +
      'Confira a situação antes de repetir.'
    )
  }
  if (podeJaTerSidoFeita(falha)) {
    return (
      `A API não aceitou a ação "${acao}" agora: ${mensagemDoErro(falha)} ` +
      'Veja a situação atual antes de repetir.'
    )
  }
  return `A ação "${acao}" não foi concluída. ${mensagemDoErro(falha)}`
}

/**
 * O formulário de ação aberto num quadro de ações. A resposta de um envio só fecha o formulário que o mandou;
 * se ele já não está na tela, um aviso diz de qual ação é a resposta. `buscarDetalhe` traz o estado atual e
 * diz se conseguiu.
 */
export function useAcaoAberta<A extends string>(
  rotulos: Record<A, string>,
  buscarDetalhe: () => Promise<boolean>,
  /** As que valem agora, segundo a API; `null` enquanto o detalhe não chegou. */
  valem: readonly A[] | null,
  naoValeMais: string,
) {
  const [aberta, definirAberta] = useState<AcaoAberta<A> | null>(null)
  const [avisos, definirAvisos] = useState<Aviso[]>([])
  const ultimaVez = useRef(0)
  const ultimoAviso = useRef(0)
  const { avisos: doFormulario, antesDeDescartar, terminou, dialogo } = useDescarte()

  // Depois de um envio sem resposta, quem mudou a situação pode ter sido a própria pessoa.
  const [semResposta, definirSemResposta] = useState<{ vez: number; falha: unknown } | null>(null)
  const deixouDeValer = aberta !== null && valem !== null && !valem.includes(aberta.acao)
  const falhaDoEnvio = semResposta?.vez === aberta?.vez ? semResposta?.falha : null

  // O formulário já saiu da tela: não há mais o que descartar.
  useEffect(() => {
    if (deixouDeValer) terminou()
  }, [deixouDeValer, terminou])

  function abrir(acao: A) {
    if (aberta?.acao === acao) return
    antesDeDescartar(() => abrirJa(acao))
  }

  function abrirJa(acao: A) {
    ultimaVez.current += 1
    definirAberta({ acao, vez: ultimaVez.current })
    definirAvisos((atuais) => atuais.filter((aviso) => aviso.pedeConferencia))
  }

  function avisar(aviso: Omit<Aviso, 'numero'>) {
    ultimoAviso.current += 1
    const numero = ultimoAviso.current
    definirAvisos((atuais) => [...atuais, { ...aviso, numero }])
  }

  /** O aviso que manda conferir a situação só sai com uma recarga pedida depois dele que deu certo. */
  async function recarregar() {
    const anteriores = ultimoAviso.current
    if (!(await buscarDetalhe())) return
    definirAvisos((atuais) =>
      atuais.filter((aviso) => !aviso.pedeConferencia || aviso.numero > anteriores),
    )
  }

  function concluir({ acao, vez }: AcaoAberta<A>, naTela: boolean) {
    definirAberta((atual) => (atual?.vez === vez ? null : atual))
    // Só o próprio formulário terminou: o que foi aberto depois dele continua com o que perder.
    if (naTela) terminou()
    avisar({ texto: `A ação "${rotulos[acao]}" foi concluída.`, variante: 'ok', pedeConferencia: false })
  }

  /** Fecha a decisão sobre o que já foi trocado, diz por quê e traz o atual. */
  function fecharDesatualizada({ vez }: AcaoAberta<A>, falha: unknown) {
    terminou()
    definirAberta((atual) => (atual?.vez === vez ? null : atual))
    avisar({ texto: mensagemDoErro(falha), variante: 'erro', pedeConferencia: false })
    void recarregar()
  }

  function falharForaDaTela({ acao }: AcaoAberta<A>, falha: unknown) {
    const pedeConferencia = !recusouOPedido(falha) || podeJaTerSidoFeita(falha)
    // Pedida antes do aviso: a recarga que nasce com ele não o tira, ou ele sumiria sem ser lido.
    if (pedeConferencia) void recarregar()
    avisar({ texto: textoDaFalha(rotulos[acao], falha), variante: 'erro', pedeConferencia })
  }

  const alertas: ReactNode[] = avisos.map(({ numero, texto, variante }) => (
    <Alerta key={numero} variante={variante}>
      {texto}
    </Alerta>
  ))
  if (deixouDeValer) {
    alertas.unshift(
      <Alerta key="nao-vale-mais">{falhaDoEnvio ? mensagemDoErro(falhaDoEnvio) : naoValeMais}</Alerta>,
    )
  }

  return {
    /** O formulário a mostrar: só enquanto a ação dele vale. */
    aberta: deixouDeValer ? null : aberta,
    avisos: alertas,
    /** A falha do último envio que caiu, ou `null` quando um novo envio começa. */
    ficarSemResposta: ({ vez }: AcaoAberta<A>, falha: unknown) => definirSemResposta({ vez, falha }),
    abrir,
    fechar: () => antesDeDescartar(() => definirAberta(null)),
    doFormulario,
    dialogo,
    concluir,
    falharForaDaTela,
    fecharDesatualizada,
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
