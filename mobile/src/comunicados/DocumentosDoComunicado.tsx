import { router } from 'expo-router'
import { Pressable, StyleSheet } from 'react-native'

import { textoDaSituacaoDoDocumento } from '@/documentos/rotulos'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Secao, Selo } from '@/ui'

import type { Comunicado } from './consultas'
import { TextoLivre } from './TextoLivre'

// Os documentos vinculados: cada título abre o detalhe do documento, que tem a sua própria tela (RF-167).
export function DocumentosDoComunicado({ documentos }: { documentos: Comunicado['documentos'] }) {
  if (documentos.length === 0) return null
  return (
    <Secao titulo={TEXTOS.documentosDoComunicado}>
      {documentos.map((documento) => {
        const arquivado = documento.situacao === 'ARQUIVADO'
        const situacao = textoDaSituacaoDoDocumento('ARQUIVADO')
        return (
          <Pressable
            key={documento.id}
            accessibilityRole="button"
            accessibilityLabel={arquivado ? `${documento.titulo}, ${situacao}` : documento.titulo}
            onPress={() => router.push({ pathname: '/documento/[id]', params: { id: documento.id } })}
            style={estilos.documento}
            testID={`comunicado-documento-${documento.id}`}
          >
            <TextoLivre>{documento.titulo}</TextoLivre>
            {arquivado && <Selo texto={situacao} tom="neutro" />}
          </Pressable>
        )
      })}
    </Secao>
  )
}

const estilos = StyleSheet.create({
  documento: {
    minHeight: ALVO_MINIMO,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
})
