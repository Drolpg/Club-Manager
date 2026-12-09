import Ionicons from '@expo/vector-icons/Ionicons'
import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { ErroDaApi } from '@/api/erros'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { atualizarNotificacoes, dataCurta, useNotificacao } from '@/notificacoes/caixa'
import { destinoDoItem } from '@/notificacoes/destino'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { ALVO_MINIMO, Tela, Texto } from '@/ui'

// Voltar sempre leva à caixa, venha a notificação da caixa ou de um toque no push: assim a aba não fica
// presa na notificação aberta.
function voltar() {
  router.navigate('/notificacoes')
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

  // Lida ou sumida, o número e a caixa mudam.
  useEffect(() => {
    if (notificacao.isSuccess || naoExisteMais) atualizarNotificacoes(cliente)
  }, [notificacao.isSuccess, naoExisteMais, cliente])

  // O destino fica sobre as abas: a pilha das notificações volta à caixa antes, para o "Voltar" do destino
  // encontrar a caixa, e não esta tela, que levaria ao destino de novo.
  useEffect(() => {
    if (!destino) return
    router.dismissTo('/notificacoes')
    router.push(destino)
  }, [destino])

  // A notificação de um toque que a API não conhece (de outra pessoa ou ID inválido): a caixa, sem texto.
  useEffect(() => {
    if (naoExisteMais && veioDoPush) router.replace('/notificacoes')
  }, [naoExisteMais, veioDoPush])

  return (
    <Tela>
      <View style={estilos.topo}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={TEXTOS.voltar}
          onPress={voltar}
          style={estilos.voltar}
          testID="notificacao-voltar"
        >
          <Ionicons name="arrow-back" size={24} color={tema.texto} />
        </Pressable>
        <Texto variante="titulo" accessibilityRole="header">
          {TEXTOS.notificacaoTitulo}
        </Texto>
      </View>
      <ScrollView contentContainerStyle={estilos.conteudo}>
        {notificacao.data && (
          <>
            <Texto variante="subtitulo">{notificacao.data.titulo}</Texto>
            <Texto>{notificacao.data.texto}</Texto>
            <Texto variante="suave" testID="notificacao-data">
              {dataCurta(notificacao.data.criada_em)}
            </Texto>
            {/* Com destino, a tela segue para ele logo: o aviso piscaria e não seria verdade. */}
            {!destino && <Texto variante="suave">{TEXTOS.itemAindaNaoAbreNoApp}</Texto>}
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
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 16 },
  voltar: { minWidth: ALVO_MINIMO, minHeight: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
  conteudo: { padding: 24, gap: 12 },
})
