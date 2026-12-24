import { dataDoInicio } from '@/formatos/data'
import { TEXTOS } from '@/textos'
import { DestaqueDoDetalhe } from '@/ui'

import type { DetalheDoDocumento } from './consultas'
import { origemDoDocumento, textoDaSituacaoDoDocumento, textoDoTipo } from './rotulos'

// O alto do detalhe, como a API devolve: a data é recortada do texto.
export function DestaqueDoDocumento({ documento }: { documento: DetalheDoDocumento }) {
  return (
    <DestaqueDoDetalhe
      testID="documento-cabecalho"
      selos={[
        {
          texto: textoDaSituacaoDoDocumento(documento.situacao),
          tom: documento.situacao === 'ARQUIVADO' ? 'neutro' : 'ok',
        },
      ]}
      titulo={documento.titulo}
      detalhes={[
        TEXTOS.linhaDoCabecalhoDoDocumento(
          textoDoTipo(documento.tipo),
          origemDoDocumento(documento),
          documento.enviado_por.nome,
          dataDoInicio(documento.criado_em),
        ),
      ]}
    />
  )
}
