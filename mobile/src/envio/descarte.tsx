import { useNavigation, usePreventRemove, useRoute } from 'expo-router'
import { createContext, useCallback, useContext, useLayoutEffect, useState, type ReactNode } from 'react'
import { Modal, StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao, Cartao, Texto } from '@/ui'

/** Um formulário com algo a perder, numa tela. */
interface Protecao {
  tela: string
  /** Fica na tela quando o formulário da ação fecha, como o campo de um comentário. */
  avulso: boolean
  /** Deixa a tela sair. */
  soltar: () => void
  /** A tela não saiu: volta a proteger. */
  religar: () => void
}

interface Descarte {
  perguntar: (descartar: () => void) => void
  protecoes: Set<Protecao>
  avisar: (texto: string) => void
}

const Contexto = createContext<Descarte>({
  perguntar: () => undefined,
  protecoes: new Set(),
  avisar: () => undefined,
})

/**
 * A pergunta "Descartar o que você preencheu?" mora na área com sessão, e não num alerta do sistema: quando a
 * sessão acaba, ela some junto, em vez de ficar por cima da entrada. O aviso do pedido que a saída cancelou
 * mora aqui pelo mesmo motivo, e porque a tela dele já saiu.
 */
export function ProvedorDoDescarte({ children }: { children: ReactNode }) {
  const [descartar, definirDescartar] = useState<(() => void) | null>(null)
  const [aviso, definirAviso] = useState<string | null>(null)
  const [descarte] = useState<Descarte>(() => ({
    perguntar: (acao) => definirDescartar(() => acao),
    protecoes: new Set(),
    avisar: definirAviso,
  }))
  const continuar = () => {
    definirDescartar(null)
    // Um descarte pode parar no meio, no formulário de outra tela: o que ficou volta a ser protegido.
    for (const protecao of descarte.protecoes) protecao.religar()
  }

  return (
    <Contexto value={descarte}>
      {children}
      {descartar !== null ? (
        <Quadro
          titulo={TEXTOS.descartarTitulo}
          texto={TEXTOS.descartarTexto}
          aoFechar={continuar}
          testID="pergunta-de-descarte"
        >
          <Botao rotulo={TEXTOS.continuarPreenchendo} aoTocar={continuar} testID="descarte-continuar" />
          <Botao
            rotulo={TEXTOS.descartar}
            variante="perigo"
            aoTocar={() => {
              definirDescartar(null)
              descartar()
            }}
            testID="descarte-confirmar"
          />
        </Quadro>
      ) : (
        aviso !== null && (
          <Quadro
            titulo={TEXTOS.pedidoNaoEnviado}
            texto={aviso}
            aoFechar={() => definirAviso(null)}
            testID="pedido-nao-enviado"
          >
            <Botao
              rotulo={TEXTOS.entendi}
              aoTocar={() => definirAviso(null)}
              testID="pedido-nao-enviado-fechar"
            />
          </Quadro>
        )
      )}
    </Contexto>
  )
}

function Quadro({
  titulo,
  texto,
  aoFechar,
  testID,
  children,
}: {
  titulo: string
  texto: string
  aoFechar: () => void
  testID: string
  children: ReactNode
}) {
  return (
    <Modal transparent animationType="fade" onRequestClose={aoFechar} testID={testID}>
      <View style={estilos.fundo} accessibilityViewIsModal>
        <Cartao>
          <Texto variante="subtitulo" accessibilityRole="header">
            {titulo}
          </Texto>
          <Texto>{texto}</Texto>
          {children}
        </Cartao>
      </View>
    </Modal>
  )
}

/**
 * Pergunta antes de sair de um formulário preenchido: pelo "Voltar" da tela ou do Android, pelo toque na aba
 * ativa e pelo atalho que o fecharia em outra aba. Trocar de aba não pergunta, porque a tela continua viva.
 * Quem chama diz quando há o que perder: vazio, em envio ou já enviado não conta. O fim da sessão não passa
 * por aqui: o roteador tira a área inteira.
 *
 * Uma tela pode ter mais de um formulário preenchido: a pergunta é uma só e vale para todos.
 */
export function usePerguntarAntesDeDescartar(haOQuePerder: boolean, { avulso = false } = {}): void {
  const { perguntar, protecoes } = useContext(Contexto)
  const trazerParaAFrente = useTrazerParaAFrente()
  const { key: tela } = useRoute()
  // Confirmado o descarte, a proteção sai junto com a repetição da saída.
  const [descartando, definirDescartando] = useState(false)
  const liberar = usePreventRemove(haOQuePerder && !descartando, ({ repeat }) => {
    trazerParaAFrente()
    perguntar(() => {
      for (const protecao of protecoes) if (protecao.tela === tela) protecao.soltar()
      repeat()
    })
  })

  useLayoutEffect(() => {
    if (!haOQuePerder) return
    const protecao: Protecao = {
      tela,
      avulso,
      soltar: () => {
        definirDescartando(true)
        liberar()
      },
      religar: () => definirDescartando(false),
    }
    protecoes.add(protecao)
    return () => void protecoes.delete(protecao)
  }, [haOQuePerder, tela, avulso, protecoes, liberar])
}

/**
 * Mostra o formulário de que a pergunta fala, na aba dele e sem nada por cima: quem continua a preencher
 * precisa vê-lo. O que está por cima só sai se também não tiver o que perder.
 */
function useTrazerParaAFrente(): () => void {
  const { protecoes } = useContext(Contexto)
  const navegacao = useNavigation()
  const { key: tela } = useRoute()
  return () => {
    const pilha = navegacao.getState()
    const abas = navegacao.getParent()
    if (navegacao.isFocused() || !pilha || !abas) return
    const porCima = pilha.routes.slice(pilha.routes.findIndex(({ key }) => key === tela) + 1)
    const protegidas = new Set([...protecoes].map((protecao) => protecao.tela))
    if (porCima.length > 0 && !porCima.some(({ key }) => protegidas.has(key))) {
      navegacao.dispatch({
        type: 'POP',
        payload: { count: porCima.length },
        target: pilha.key,
        // Sem origem, a conta é a partir da tela da frente, e não do formulário.
        source: undefined,
      })
    }
    const aba = abas.getState()?.routes.find(({ state }) => state?.key === pilha.key)
    if (aba) abas.dispatch({ type: 'JUMP_TO', payload: { name: aba.name } })
  }
}

/** Faz a ação, perguntando antes se ela apagaria algo que a pessoa preencheu. */
export function usePergunta(): (haOQuePerder: boolean, acao: () => void) => void {
  const { perguntar } = useContext(Contexto)
  return (haOQuePerder, acao) => {
    if (haOQuePerder) perguntar(acao)
    else acao()
  }
}

/** Para fechar ou trocar o formulário de ação aberto nesta tela: com ele preenchido, pergunta antes. */
export function useAntesDeFecharAcao(): (acao: () => void) => void {
  const { protecoes } = useContext(Contexto)
  const { key: tela } = useRoute()
  const perguntar = usePergunta()
  return (acao) =>
    perguntar(
      [...protecoes].some((protecao) => protecao.tela === tela && !protecao.avulso),
      acao,
    )
}

/** Diz, com a tela já fechada, que a saída cancelou um pedido que ainda não tinha ido. */
export function useAvisarPedidoNaoEnviado(): () => void {
  const { avisar } = useContext(Contexto)
  return useCallback(() => avisar(TEXTOS.saiuAntesDeEnviar), [avisar])
}

/** Se os valores de um formulário mudaram desde que ele abriu. Vale para dados simples. */
export function mudou<Valores>(atuais: Valores, iniciais: Valores): boolean {
  return JSON.stringify(atuais) !== JSON.stringify(iniciais)
}

const estilos = StyleSheet.create({
  fundo: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
})
