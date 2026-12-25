import { useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { mudou } from '@/envio/descarte'
import { TEXTOS } from '@/textos'
import { itensDasPaginas, ListaEmCartao, Texto } from '@/ui'

import { usePodePublicarComunicado } from './acoesGerais'
import { SEM_FILTROS_DO_FEED, useFeed, useTrocarFiltrosDoFeed } from './consultas'
import { FiltrosDoFeed } from './FiltrosDoFeed'
import { ItemDoComunicado } from './ItemDoComunicado'

// O feed da diretoria: os fixados primeiro, só da primeira página, e os demais do mais novo para o mais
// antigo, de 20 em 20 com cursor (RF-096, RF-167, RN-014). A busca e o tipo valem para os dois (RF-172).
export function ListaDoFeed({ children }: { children?: ReactNode }) {
  const [filtros, definirFiltros] = useState(SEM_FILTROS_DO_FEED)
  const podePublicar = usePodePublicarComunicado()
  const lista = useFeed(filtros)
  const trocarFiltros = useTrocarFiltrosDoFeed(filtros, definirFiltros)
  const fixados = lista.data?.pages[0]?.fixados ?? []
  const vazio = filtros.tipo ? TEXTOS.nenhumComunicadoEncontrado : TEXTOS.nenhumComunicadoPublicado
  return (
    <ListaEmCartao
      separados
      consulta={lista}
      itens={itensDasPaginas(lista.data)}
      chave={(item) => item.id}
      desenhar={(item) => <ItemDoComunicado item={item} />}
      vazio={fixados.length === 0 ? vazio : undefined}
      orientacao={podePublicar ? TEXTOS.orientacoes.publicarComunicado : TEXTOS.orientacoes.feed}
      filtrada={mudou(filtros, SEM_FILTROS_DO_FEED)}
      busca={filtros.busca}
      antesDaLista={fixados.length}
      testID="feed-lista"
      testIDDeMais="feed-carregar-mais"
    >
      {children}
      <FiltrosDoFeed filtros={filtros} aoMudar={trocarFiltros} />
      {fixados.length > 0 && (
        <View style={estilos.fixados}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.fixados}
          </Texto>
          {fixados.map((item) => (
            <ItemDoComunicado key={item.id} item={item} />
          ))}
        </View>
      )}
    </ListaEmCartao>
  )
}

const estilos = StyleSheet.create({ fixados: { gap: 14 } })
