import { StyleSheet, View } from 'react-native'

import { SEM_FILTROS_DE_DOCUMENTOS, useDocumentos } from '@/documentos/consultas'
import { textoDaSituacaoDoDocumento } from '@/documentos/rotulos'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, ItemDeEscolha, Secao, Texto } from '@/ui'

// Os documentos vigentes da aba que o comunicado pode indexar: cada um marcável, nenhum, um ou vários.
// Reaproveita a consulta da lista de documentos (mesmo cache e mesmo "Carregar mais"); a API confere cada
// documento ao salvar. Na edição, os documentos que o comunicado já indexa vêm primeiro, mesmo arquivados.
export function EscolhaDeDocumentos({
  marcados,
  aoAlternar,
  erros,
  jaLigados = [],
}: {
  marcados: string[]
  aoAlternar: (id: string) => void
  erros?: string[] | undefined
  jaLigados?: { id: string; titulo: string; situacao: string }[]
}) {
  const conectado = useConectado()
  const lista = useDocumentos(SEM_FILTROS_DE_DOCUMENTOS)
  const ligados = new Set(jaLigados.map((documento) => documento.id))
  const vigentes = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const documentos = [...jaLigados, ...vigentes.filter((documento) => !ligados.has(documento.id))]

  return (
    <Secao titulo={TEXTOS.documentosDaAba}>
      {lista.isError && !lista.data && jaLigados.length === 0 ? (
        <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />
      ) : !lista.data && jaLigados.length === 0 ? (
        <Texto variante="suave">{TEXTOS.carregando}</Texto>
      ) : documentos.length === 0 ? (
        <Texto>{TEXTOS.nenhumDocumentoVigenteNaAba}</Texto>
      ) : (
        <View style={estilos.lista}>
          {documentos.map((documento) => (
            <ItemDeEscolha
              key={documento.id}
              rotulo={documento.titulo}
              {...(documento.situacao === 'ARQUIVADO'
                ? { observacao: textoDaSituacaoDoDocumento('ARQUIVADO') }
                : {})}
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
