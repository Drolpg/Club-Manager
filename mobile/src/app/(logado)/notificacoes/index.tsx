import { useQueryClient } from '@tanstack/react-query'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useRef } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import {
  atualizarNotificacoes,
  dataCurta,
  useCaixa,
  useLerTodas,
  type Notificacao,
} from '@/notificacoes/caixa'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { ALVO_MINIMO, Botao, Tela, Texto } from '@/ui'

export default function Caixa() {
  const cliente = useQueryClient()
  const conectado = useConectado()
  const caixa = useCaixa()
  const lerTodas = useLerTodas()

  // A caixa carrega ao montar; ao voltar a ela (pela aba ou da notificação aberta), atualiza.
  const primeiroFoco = useRef(true)
  useFocusEffect(
    useCallback(() => {
      if (primeiroFoco.current) {
        primeiroFoco.current = false
        return
      }
      atualizarNotificacoes(cliente)
    }, [cliente]),
  )

  const itens = caixa.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const falhaDaAcao = lerTodas.isError
    ? mensagemDoErro(lerTodas.error)
    : caixa.isFetchNextPageError
      ? mensagemDoErro(caixa.error)
      : null

  return (
    <Tela>
      <View style={estilos.topo}>
        <Texto variante="titulo" accessibilityRole="header">
          {TEXTOS.caixaTitulo}
        </Texto>
      </View>
      {caixa.isError && !caixa.data ? (
        <View style={estilos.falha}>
          <Texto variante="erro">{mensagemDoErro(caixa.error)}</Texto>
          <Botao
            rotulo={TEXTOS.tentarDeNovo}
            aoTocar={() => void caixa.refetch()}
            desabilitado={!conectado}
            testID="caixa-tentar"
          />
        </View>
      ) : caixa.data ? (
        <FlatList
          testID="caixa-lista"
          data={itens}
          keyExtractor={(item) => item.id}
          contentContainerStyle={estilos.lista}
          refreshControl={
            <RefreshControl refreshing={caixa.isRefetching} onRefresh={() => void caixa.refetch()} />
          }
          ListHeaderComponent={
            <View style={estilos.cabecalho}>
              <Botao
                rotulo={TEXTOS.marcarTodasComoLidas}
                variante="secundario"
                aoTocar={() => lerTodas.mutate()}
                desabilitado={!conectado || lerTodas.isPending}
                testID="caixa-marcar-todas"
              />
              {falhaDaAcao && <Texto variante="erro">{falhaDaAcao}</Texto>}
            </View>
          }
          ListEmptyComponent={<Texto>{TEXTOS.caixaVazia}</Texto>}
          ListFooterComponent={
            caixa.hasNextPage ? (
              <Botao
                rotulo={TEXTOS.carregarMais}
                variante="secundario"
                aoTocar={() => void caixa.fetchNextPage()}
                desabilitado={!conectado || caixa.isFetchingNextPage}
                testID="caixa-carregar-mais"
              />
            ) : undefined
          }
          renderItem={({ item }) => <ItemDaCaixa item={item} desabilitado={!conectado} />}
        />
      ) : null}
    </Tela>
  )
}

function ItemDaCaixa({ item, desabilitado }: { item: Notificacao; desabilitado: boolean }) {
  const { tema } = useMarca()
  const nova = !item.lida_em
  return (
    <Pressable
      testID={`caixa-item-${item.id}`}
      accessibilityRole="button"
      accessibilityState={{ disabled: desabilitado }}
      disabled={desabilitado}
      onPress={() => router.push(`/notificacoes/${item.id}`)}
      style={[estilos.item, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      <View style={estilos.linhaDoTitulo}>
        <Texto variante="forte" style={estilos.titulo}>
          {item.titulo}
        </Texto>
        {nova && (
          <Texto variante="forte" style={[estilos.selo, { color: tema.marcaPrimaria }]}>
            {TEXTOS.seloNova}
          </Texto>
        )}
      </View>
      <Texto>{item.texto}</Texto>
      <Texto variante="suave" testID={`caixa-data-${item.id}`}>
        {dataCurta(item.criada_em)}
      </Texto>
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  topo: { paddingHorizontal: 24, paddingTop: 24 },
  falha: { padding: 24, gap: 12 },
  lista: { padding: 24, gap: 12 },
  cabecalho: { gap: 8, marginBottom: 4 },
  item: { minHeight: ALVO_MINIMO, borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
  linhaDoTitulo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titulo: { flex: 1 },
  selo: { fontSize: 14 },
})
