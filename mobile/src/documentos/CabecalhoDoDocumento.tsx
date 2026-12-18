import { StyleSheet, View } from 'react-native'

import { dataDoInicio } from '@/formatos/data'
import { TEXTOS } from '@/textos'
import { Selo, Texto } from '@/ui'

import type { DetalheDoDocumento } from './consultas'
import { origemDoDocumento, textoDaSituacaoDoDocumento, textoDoTipo } from './rotulos'

// Os dados do documento como a API devolve (o título fica no topo da tela): a data recortada do texto.
export function CabecalhoDoDocumento({ documento }: { documento: DetalheDoDocumento }) {
  const situacao = textoDaSituacaoDoDocumento(documento.situacao)
  return (
    <View style={estilos.cabecalho} testID="documento-cabecalho">
      <Selo texto={situacao} tom={documento.situacao === 'ARQUIVADO' ? 'neutro' : 'ok'} />
      <Texto>
        {TEXTOS.linhaDoCabecalhoDoDocumento(
          textoDoTipo(documento.tipo),
          origemDoDocumento(documento),
          documento.enviado_por.nome,
          dataDoInicio(documento.criado_em),
        )}
      </Texto>
      {documento.descricao ? <Texto>{documento.descricao}</Texto> : null}
    </View>
  )
}

const estilos = StyleSheet.create({ cabecalho: { gap: 8 } })
