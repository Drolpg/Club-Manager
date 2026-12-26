import { useQueryClient } from '@tanstack/react-query'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'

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
import {
  Botao,
  Interruptor,
  itensDasPaginas,
  LinhaDeItem,
  LinhaDoCartao,
  ListaEmCartao,
  Selo,
  Tela,
  Texto,
} from '@/ui'

export default function Caixa() {
  const cliente = useQueryClient()
  const conectado = useConectado()
  const [soNaoLidas, definirSoNaoLidas] = useState(false)
  const caixa = useCaixa(soNaoLidas)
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

  return (
    <Tela>
      <View style={estilos.topo}>
        <Texto variante="titulo" accessibilityRole="header">
          {TEXTOS.caixaTitulo}
        </Texto>
      </View>
      <ListaEmCartao
        // O nome só vale com a caixa recebida: é por ele que o ponta a ponta sabe que ela chegou.
        testID={caixa.data && 'caixa-lista'}
        testIDDeMais="caixa-carregar-mais"
        consulta={caixa}
        itens={itensDasPaginas(caixa.data)}
        chave={(item) => item.id}
        desenhar={(item, posicao) => (
          <LinhaDoCartao {...posicao} testID={`linha-${item.id}`}>
            <ItemDaCaixa item={item} desabilitado={!conectado} divisoria={!posicao.primeira} />
          </LinhaDoCartao>
        )}
        vazio={soNaoLidas ? TEXTOS.nenhumaNaoLida : TEXTOS.caixaVazia}
        orientacao={soNaoLidas ? TEXTOS.orientacoes.avisosJaLidos : TEXTOS.orientacoes.avisos}
      >
        <View style={estilos.linha}>
          <Texto>{TEXTOS.soNaoLidas}</Texto>
          <Interruptor
            rotulo={TEXTOS.soNaoLidas}
            ligado={soNaoLidas}
            aoMudar={definirSoNaoLidas}
            testID="caixa-so-nao-lidas"
          />
        </View>
        {caixa.data && (
          <Botao
            rotulo={TEXTOS.marcarTodasComoLidas}
            variante="secundario"
            aoTocar={() => lerTodas.mutate()}
            desabilitado={!conectado || lerTodas.isPending}
            testID="caixa-marcar-todas"
          />
        )}
        {lerTodas.isError && <Texto variante="erro">{mensagemDoErro(lerTodas.error)}</Texto>}
      </ListaEmCartao>
    </Tela>
  )
}

interface PropsDoItem {
  item: Notificacao
  desabilitado: boolean
  divisoria: boolean
}

function ItemDaCaixa({ item, desabilitado, divisoria }: PropsDoItem) {
  const { tema } = useMarca()
  const nova = !item.lida_em
  const data = dataCurta(item.criada_em)
  return (
    <View style={divisoria && [estilos.divisoria, { borderTopColor: tema.cartaoBorda }]}>
      <LinhaDeItem
        icone="notifications-outline"
        titulo={item.titulo}
        detalhe={item.texto}
        aoLado={nova && <Selo texto={TEXTOS.seloNova} tom="marca" />}
        rotulo={[...(nova ? [TEXTOS.seloNova] : []), item.titulo, item.texto, data].join(', ')}
        desabilitado={desabilitado}
        aoTocar={() => router.push(`/notificacoes/${item.id}`)}
        testID={`caixa-item-${item.id}`}
      >
        <Texto variante="suave" testID={`caixa-data-${item.id}`}>
          {data}
        </Texto>
      </LinhaDeItem>
    </View>
  )
}

const estilos = StyleSheet.create({
  topo: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
  divisoria: { borderTopWidth: 1 },
  linha: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
