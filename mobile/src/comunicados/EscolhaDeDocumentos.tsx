import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { SEM_FILTROS_DE_DOCUMENTOS, tituloDigitado, useDocumentos } from '@/documentos/consultas'
import { textoDaSituacaoDoDocumento } from '@/documentos/rotulos'
import { EstadoDaLista } from '@/financeiro/EstadoDaLista'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, CampoDeBusca, ItemDeEscolha, Secao, Texto, useBuscaDigitada } from '@/ui'

interface DocumentoDaEscolha {
  id: string
  titulo: string
  situacao: string
}

// Os documentos vigentes da aba que o comunicado pode indexar: cada um marcável, nenhum, um ou vários.
// Reaproveita a consulta da lista de documentos (mesmo cache e mesmo "Carregar mais"); a API confere cada
// documento ao salvar. Na edição, os documentos que o comunicado já indexa vêm primeiro, mesmo arquivados. A
// busca por título é a da API; o que foi marcado continua à vista mesmo fora do resultado.
export function EscolhaDeDocumentos({
  marcados,
  aoAlternar,
  erros,
  jaLigados = [],
}: {
  marcados: string[]
  aoAlternar: (id: string) => void
  erros?: string[] | undefined
  jaLigados?: DocumentoDaEscolha[]
}) {
  const conectado = useConectado()
  const [titulo, definirTitulo] = useState('')
  const [texto, definirTexto] = useBuscaDigitada(titulo, definirTitulo, tituloDigitado)
  const lista = useDocumentos({ ...SEM_FILTROS_DE_DOCUMENTOS, titulo })
  const [jaMarcados, definirJaMarcados] = useState<DocumentoDaEscolha[]>([])
  const vigentes = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const achados = new Set(vigentes.map((documento) => documento.id))
  const ligados = new Set(jaLigados.map((documento) => documento.id))
  const foraDoResultado = jaMarcados.filter(
    ({ id }) => marcados.includes(id) && !achados.has(id) && !ligados.has(id),
  )
  const fixos = [...jaLigados, ...foraDoResultado]
  const repetidos = new Set(fixos.map((documento) => documento.id))
  const documentos = [...fixos, ...vigentes.filter((documento) => !repetidos.has(documento.id))]
  const buscando = titulo !== '' || texto !== ''

  function alternar(documento: DocumentoDaEscolha) {
    definirJaMarcados((atuais) => [...atuais.filter(({ id }) => id !== documento.id), documento])
    aoAlternar(documento.id)
  }

  return (
    <Secao titulo={TEXTOS.documentosDaAba}>
      {(buscando || vigentes.length > 0) && (
        <CampoDeBusca
          rotulo={TEXTOS.buscarPorTitulo}
          valor={texto}
          aoMudar={definirTexto}
          testID="comunicado-documentos-busca"
        />
      )}
      {documentos.length > 0 && (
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
              aoEscolher={() => alternar(documento)}
              testID={`comunicado-documento-escolha-${documento.id}`}
            />
          ))}
        </View>
      )}
      {!lista.data ? (
        // Sem busca, quem edita já tem os ligados à vista e pode seguir sem o resto da lista.
        (buscando || jaLigados.length === 0) && <EstadoDaLista consulta={lista} />
      ) : buscando && vigentes.length === 0 ? (
        <>
          <Texto>{TEXTOS.nenhumDocumento}</Texto>
          <Texto variante="suave">{TEXTOS.orientacoes.outroTitulo}</Texto>
        </>
      ) : (
        documentos.length === 0 && <Texto>{TEXTOS.nenhumDocumentoVigenteNaAba}</Texto>
      )}
      {lista.isFetchNextPageError && <Texto variante="erro">{mensagemDoErro(lista.error)}</Texto>}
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
