import { useState, type ReactNode } from 'react'

import { mudou } from '@/envio/descarte'
import { TEXTOS } from '@/textos'
import { itensDasPaginas, ListaEmCartao } from '@/ui'

import { usePodeEnviarDocumento } from './acoesGerais'
import {
  SEM_FILTROS_DE_DOCUMENTOS,
  useDocumentos,
  useTrocarFiltrosDeDocumentos,
  type FiltrosDeDocumentos as Filtros,
} from './consultas'
import { FiltrosDeDocumentos } from './FiltrosDeDocumentos'
import { ItemDoDocumento } from './ItemDoDocumento'

// Os documentos e as atas do clube, do mais novo para o mais antigo (RF-098, RF-099).
export function ListaDeDocumentos({ children }: { children?: ReactNode }) {
  const [filtros, definirFiltros] = useState<Filtros>(SEM_FILTROS_DE_DOCUMENTOS)
  const podeEnviar = usePodeEnviarDocumento()
  const lista = useDocumentos(filtros)
  const trocarFiltros = useTrocarFiltrosDeDocumentos(filtros, definirFiltros)
  return (
    <ListaEmCartao
      separados
      consulta={lista}
      itens={itensDasPaginas(lista.data)}
      chave={(item) => item.id}
      desenhar={(item) => <ItemDoDocumento item={item} />}
      vazio={TEXTOS.nenhumDocumento}
      orientacao={podeEnviar ? TEXTOS.orientacoes.enviarDocumento : TEXTOS.orientacoes.documentos}
      filtrada={mudou(filtros, SEM_FILTROS_DE_DOCUMENTOS)}
      busca={filtros.titulo.trim()}
      testID="documentos-lista"
      testIDDeMais="documentos-carregar-mais"
    >
      {children}
      <FiltrosDeDocumentos filtros={filtros} aoMudar={trocarFiltros} />
    </ListaEmCartao>
  )
}
