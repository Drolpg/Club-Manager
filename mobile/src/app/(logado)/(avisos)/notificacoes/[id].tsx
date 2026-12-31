import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams, useNavigation } from 'expo-router'
import { useCallback, useEffect } from 'react'
import { ScrollView, StyleSheet } from 'react-native'

import { ErroDaApi } from '@/api/erros'
import { useNavegarNoFoco } from '@/envio/useNavegarNoFoco'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { atualizarNotificacoes, dataCurta, useNotificacao } from '@/notificacoes/caixa'
import { destinoDoItem, falaDoProprioAcesso, listaDaNotificacao } from '@/notificacoes/destino'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Cartao, Destaque, Tela, Texto } from '@/ui'

// Abrir pela caixa e abrir pelo push chegam aqui: a tela lê a notificação na API (o que a marca como lida) e
// segue para o destino do tipo de item, se houver um.
export default function NotificacaoAberta() {
  const { id, origem } = useLocalSearchParams<{ id: string; origem?: string }>()
  const veioDoPush = origem === 'push'
  const { tema } = useMarca()
  const cliente = useQueryClient()
  const notificacao = useNotificacao(id)
  const naoExisteMais = notificacao.error instanceof ErroDaApi && notificacao.error.status === 404
  const lida = notificacao.data
  const destino = lida ? destinoDoItem(lida.item_tipo, lida.item_id) : null
  const lista = lida ? listaDaNotificacao(lida.tipo) : null
  const navegarNoFoco = useNavegarNoFoco()
  const navegacao = useNavigation()

  // Volta ao que está embaixo: a caixa de antes, com o filtro que estava ligado, ou o que a pessoa fazia
  // nesta aba quando tocou no push. Sem nada embaixo, a caixa: a aba não fica presa na notificação aberta.
  const voltar = useCallback(() => {
    if ((navegacao.getState()?.index ?? 0) > 0) navegacao.goBack()
    else router.dismissTo('/notificacoes')
  }, [navegacao])

  // Lida ou sumida, o número e a caixa mudam.
  useEffect(() => {
    if (notificacao.isSuccess || naoExisteMais) atualizarNotificacoes(cliente)
  }, [notificacao.isSuccess, naoExisteMais, cliente])

  // O destino abre nesta aba, no lugar desta tela: o "Voltar" dele não pode encontrá-la, que levaria ao
  // destino de novo. É uma ação só: voltar antes à caixa fecharia um formulário aberto embaixo, e a recusa
  // dele deixaria passar a ação seguinte.
  useEffect(() => {
    if (!destino) return
    navegarNoFoco(() => router.replace(destino))
  }, [destino, navegarNoFoco])

  // A lista fica em outra aba: esta tela sai antes, para a aba de avisos não guardar uma notificação que
  // levaria à lista de novo.
  useEffect(() => {
    if (!lista) return
    navegarNoFoco(() => {
      voltar()
      router.dismissTo(lista)
    })
  }, [lista, navegarNoFoco, voltar])

  // A notificação de um toque que a API não conhece (de outra pessoa ou ID inválido) some, sem texto.
  useEffect(() => {
    if (naoExisteMais && veioDoPush) navegarNoFoco(voltar)
  }, [naoExisteMais, veioDoPush, navegarNoFoco, voltar])

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.notificacaoTitulo} testID="notificacao-voltar" aoVoltar={voltar} />
      <ScrollView contentContainerStyle={estilos.conteudo}>
        {lida && (
          <>
            <Destaque
              testID="destaque-da-notificacao"
              topo={
                <Texto variante="saudacao" accessibilityRole="header" style={{ color: tema.destaqueTexto }}>
                  {lida.titulo}
                </Texto>
              }
            >
              <Texto variante="suave" testID="notificacao-data" style={{ color: tema.destaqueTextoSuave }}>
                {dataCurta(lida.criada_em)}
              </Texto>
            </Destaque>
            <Cartao>
              <Texto>{lida.texto}</Texto>
              {/* Fica aberta: só este texto diz o que mudou, e "Meu acesso" mostra como ficou. */}
              {falaDoProprioAcesso(lida.item_tipo) && (
                <Botao
                  rotulo={TEXTOS.verMeuAcesso}
                  variante="secundario"
                  aoTocar={() => router.push('/perfil')}
                  testID="notificacao-ver-meu-acesso"
                />
              )}
            </Cartao>
          </>
        )}
        {notificacao.isError && !(naoExisteMais && veioDoPush) && (
          <Texto variante="erro">
            {naoExisteMais ? TEXTOS.algoDeuErrado : mensagemDoErro(notificacao.error)}
          </Texto>
        )}
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
