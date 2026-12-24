import { usePreventRemove } from 'expo-router'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { Modal, StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao, Cartao, Texto } from '@/ui'

type Perguntar = (descartar: () => void) => void

const Pergunta = createContext<Perguntar>(() => undefined)

/**
 * A pergunta "Descartar o que você preencheu?" mora na área com sessão, e não num alerta do sistema: quando a
 * sessão acaba, ela some junto, em vez de ficar por cima da entrada.
 */
export function ProvedorDoDescarte({ children }: { children: ReactNode }) {
  const [descartar, definirDescartar] = useState<(() => void) | null>(null)
  const perguntar = useCallback<Perguntar>((acao) => definirDescartar(() => acao), [])
  const fechar = () => definirDescartar(null)

  return (
    <Pergunta value={perguntar}>
      {children}
      {descartar !== null && (
        <Modal transparent animationType="fade" onRequestClose={fechar} testID="pergunta-de-descarte">
          <View style={estilos.fundo} accessibilityViewIsModal>
            <Cartao>
              <Texto variante="subtitulo" accessibilityRole="header">
                {TEXTOS.descartarTitulo}
              </Texto>
              <Texto>{TEXTOS.descartarTexto}</Texto>
              <Botao rotulo={TEXTOS.continuarPreenchendo} aoTocar={fechar} testID="descarte-continuar" />
              <Botao
                rotulo={TEXTOS.descartar}
                variante="perigo"
                aoTocar={() => {
                  fechar()
                  descartar()
                }}
                testID="descarte-confirmar"
              />
            </Cartao>
          </View>
        </Modal>
      )}
    </Pergunta>
  )
}

/**
 * Pergunta antes de sair de um formulário preenchido: pelo "Voltar" da tela ou do Android e pelo toque na aba
 * ativa. Trocar de aba não pergunta, porque a tela continua viva. Quem chama diz quando há o que perder:
 * vazio, em envio ou já enviado não conta. O fim da sessão não passa por aqui: o roteador tira a
 * área inteira.
 */
export function usePerguntarAntesDeDescartar(haOQuePerder: boolean): void {
  const perguntar = useContext(Pergunta)
  // Confirmado o descarte, a proteção sai junto com a repetição da saída.
  const [descartando, definirDescartando] = useState(false)
  usePreventRemove(haOQuePerder && !descartando, ({ repeat }) =>
    perguntar(() => {
      definirDescartando(true)
      repeat()
    }),
  )
}

/** Se os valores de um formulário mudaram desde que ele abriu. Vale para dados simples. */
export function mudou<Valores>(atuais: Valores, iniciais: Valores): boolean {
  return JSON.stringify(atuais) !== JSON.stringify(iniciais)
}

const estilos = StyleSheet.create({
  fundo: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
})
