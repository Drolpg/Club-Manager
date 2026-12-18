import { StyleSheet, View } from 'react-native'

import { SEM_FILTROS_DE_DOCUMENTOS, useDocumentos } from '@/documentos/consultas'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, ItemDeEscolha, Secao, Texto } from '@/ui'

// Os documentos vigentes da aba que o comunicado pode indexar: cada um marcável, nenhum, um ou vários.
// Reaproveita a consulta da lista de documentos (mesmo cache e mesmo "Carregar mais"); a API confere cada
// documento ao publicar.
export function EscolhaDeDocumentos({
  marcados,
  aoAlternar,
  erros,
}: {
  marcados: string[]
  aoAlternar: (id: string) => void
  erros?: string[] | undefined
}) {
  const conectado = useConectado()
  const lista = useDocumentos(SEM_FILTROS_DE_DOCUMENTOS)
  const documentos = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []

  return (
    <Secao titulo={TEXTOS.documentosDaAba}>
      {lista.isError && !lista.data ? (
        <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />
      ) : !lista.data ? (
        <Texto variante="suave">{TEXTOS.carregando}</Texto>
      ) : documentos.length === 0 ? (
        <Texto>{TEXTOS.nenhumDocumentoVigenteNaAba}</Texto>
      ) : (
        <View style={estilos.lista}>
          {documentos.map((documento) => (
            <ItemDeEscolha
              key={documento.id}
              rotulo={documento.titulo}
              papel="checkbox"
              escolhido={marcados.includes(documento.id)}
              aoEscolher={() => aoAlternar(documento.id)}
              testID={`comunicado-documento-escolha-${documento.id}`}
            />
          ))}
        </View>
      )}
      {lista.hasNextPage && (
        <Botao
          rotulo={TEXTOS.carregarMaisDocumentos}
          variante="secundario"
          aoTocar={() => void lista.fetchNextPage()}
          desabilitado={!conectado || lista.isFetchingNextPage}
          testID="comunicado-documentos-mais"
        />
      )}
      {(erros ?? []).map((mensagem) => (
        <Texto key={mensagem} variante="erro">
          {mensagem}
        </Texto>
      ))}
    </Secao>
  )
}

const estilos = StyleSheet.create({ lista: { gap: 4 } })
