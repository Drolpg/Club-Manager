import { useEffect, useRef, useState, type ReactElement } from 'react'
import { recusouOPedido } from './api/client'
import { Alerta } from './componentes'
import { mensagemDoErro } from './mensagens'

/** `vez` distingue cada abertura: a mesma ação reaberta é outro formulário. */
interface AcaoAberta<A extends string> {
  acao: A
  vez: number
}

/** Só a recusa da API prova que nada foi gravado: o resto não diz que a ação falhou. */
function textoDaFalha(acao: string, falha: unknown): string {
  return recusouOPedido(falha)
    ? `A ação "${acao}" não foi concluída. ${mensagemDoErro(falha)}`
    : `A ação "${acao}" ficou sem resposta e pode ter sido gravada. Confira a situação antes de repetir.`
}

/**
 * O formulário de ação aberto num quadro de ações. A resposta de um envio só fecha o formulário que o mandou;
 * se ele já não está na tela, um aviso diz de qual ação é a resposta. `recarregar` busca o estado atual.
 */
export function useAcaoAberta<A extends string>(
  rotulos: Record<A, string>,
  recarregar: () => Promise<boolean>,
) {
  const [aberta, definirAberta] = useState<AcaoAberta<A> | null>(null)
  const [avisos, definirAvisos] = useState<ReactElement[]>([])
  const ultimaVez = useRef(0)

  function abrir(acao: A) {
    if (aberta?.acao === acao) return
    ultimaVez.current += 1
    definirAberta({ acao, vez: ultimaVez.current })
    definirAvisos([])
  }

  function avisar(vez: number, texto: string, variante: 'ok' | 'erro') {
    const aviso = (
      <Alerta key={vez} variante={variante}>
        {texto}
      </Alerta>
    )
    definirAvisos((atuais) => [...atuais, aviso])
  }

  function concluir({ acao, vez }: AcaoAberta<A>, naTela: boolean) {
    definirAberta((atual) => (atual?.vez === vez ? null : atual))
    if (!naTela) avisar(vez, `A ação "${rotulos[acao]}" foi concluída.`, 'ok')
  }

  function falharForaDaTela({ acao, vez }: AcaoAberta<A>, falha: unknown) {
    avisar(vez, textoDaFalha(rotulos[acao], falha), 'erro')
    if (!recusouOPedido(falha)) void recarregar()
  }

  return { aberta, avisos, abrir, fechar: () => definirAberta(null), concluir, falharForaDaTela, recarregar }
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
