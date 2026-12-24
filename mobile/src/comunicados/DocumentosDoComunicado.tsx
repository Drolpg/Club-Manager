import { router } from 'expo-router'

import { textoDaSituacaoDoDocumento } from '@/documentos/rotulos'
import { TEXTOS } from '@/textos'
import { LinhaDeItem, Secao, Selo } from '@/ui'

import type { Comunicado } from './consultas'

// Os documentos vinculados: cada título abre o detalhe do documento, que tem a sua própria tela (RF-167).
export function DocumentosDoComunicado({ documentos }: { documentos: Comunicado['documentos'] }) {
  if (documentos.length === 0) return null
  return (
    <Secao titulo={TEXTOS.documentosDoComunicado} tipo="linhas">
      {documentos.map((documento) => {
        const arquivado = documento.situacao === 'ARQUIVADO'
        const situacao = textoDaSituacaoDoDocumento('ARQUIVADO')
        return (
          <LinhaDeItem
            key={documento.id}
            icone="document-outline"
            titulo={documento.titulo}
            aoLado={arquivado && <Selo texto={situacao} tom="neutro" />}
            rotulo={arquivado ? `${documento.titulo}, ${situacao}` : documento.titulo}
            aoTocar={() => router.push({ pathname: '/documento/[id]', params: { id: documento.id } })}
            testID={`comunicado-documento-${documento.id}`}
          />
        )
      })}
    </Secao>
  )
}
