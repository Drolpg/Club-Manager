import { router } from 'expo-router'

import { TEXTOS } from '@/textos'
import { CartaoTocavel, CorpoDoRegistro, Texto } from '@/ui'

import type { DocumentoDaLista } from './consultas'
import { origemDoDocumento, textoDaSituacaoDoDocumento, textoDoTipo } from './rotulos'

// Um documento ou ata tocável: o toque só abre o detalhe, onde ficam as versões e o arquivo.
export function ItemDoDocumento({ item }: { item: DocumentoDaLista }) {
  const linha = TEXTOS.linhaDoDocumento(
    textoDoTipo(item.tipo),
    origemDoDocumento(item),
    item.versao_atual,
    item.enviado_por.nome,
  )
  const situacao = textoDaSituacaoDoDocumento(item.situacao)
  return (
    <CartaoTocavel
      rotulo={[item.titulo, linha, situacao].join(', ')}
      aoTocar={() => router.push({ pathname: '/documento/[id]', params: { id: item.id } })}
      testID={`documento-${item.id}`}
    >
      <CorpoDoRegistro
        titulo={item.titulo}
        detalhes={[[linha]]}
        selos={[{ texto: situacao, tom: item.situacao === 'ARQUIVADO' ? 'neutro' : 'ok' }]}
        testID={`corpo-${item.id}`}
      />
      {item.descricao ? <Texto>{item.descricao}</Texto> : null}
    </CartaoTocavel>
  )
}
