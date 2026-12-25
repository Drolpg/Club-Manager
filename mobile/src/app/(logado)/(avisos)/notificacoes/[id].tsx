import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { ScrollView, StyleSheet } from 'react-native'

import { ErroDaApi } from '@/api/erros'
import { useNavegarNoFoco } from '@/envio/useNavegarNoFoco'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { atualizarNotificacoes, dataCurta, useNotificacao } from '@/notificacoes/caixa'
import { destinoDoItem } from '@/notificacoes/destino'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Cartao, Destaque, Tela, Texto } from '@/ui'

// Voltar sempre leva à caixa, venha a notificação da caixa ou de um toque no push: assim a aba não fica
// presa na notificação aberta. É a mesma caixa de antes, com o filtro que estava ligado, e não outra por cima.
function voltar() {
  router.dismissTo('/notificacoes')
}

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
  const navegarNoFoco = useNavegarNoFoco()

  // Lida ou sumida, o número e a caixa mudam.
  useEffect(() => {
    if (notificacao.isSuccess || naoExisteMais) atualizarNotificacoes(cliente)
  }, [notificacao.isSuccess, naoExisteMais, cliente])

  // O destino abre nesta aba: a pilha dela volta à caixa antes, para o "Voltar" do destino encontrar a caixa,
  // e não esta tela, que levaria ao destino de novo.
  useEffect(() => {
    if (!destino) return
    navegarNoFoco(() => {
      router.dismissTo('/notificacoes')
      router.push(destino)
    })
  }, [destino, navegarNoFoco])

  // A notificação de um toque que a API não conhece (de outra pessoa ou ID inválido): a caixa, sem texto.
  useEffect(() => {
    if (naoExisteMais && veioDoPush) navegarNoFoco(() => router.replace('/notificacoes'))
  }, [naoExisteMais, veioDoPush, navegarNoFoco])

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
              {/* Com destino, a tela segue para ele logo: o aviso piscaria e não seria verdade. */}
              {!destino && <Texto variante="suave">{TEXTOS.itemAindaNaoAbreNoApp}</Texto>}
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
