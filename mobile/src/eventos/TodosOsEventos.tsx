import type { ReactNode } from 'react'

import { TEXTOS } from '@/textos'
import { itensDasPaginas, ListaEmCartao } from '@/ui'

import { useEventos, useTrocarFiltrosEventos, type FiltrosEventos } from './consultas'
import { FiltrosDeEventos } from './FiltrosDeEventos'
import { ItemDoEvento } from './ItemDoEvento'

// Todos os eventos, em qualquer situação, do mais novo para o mais antigo (RF-090; RN-021).
export function TodosOsEventos({
  filtros,
  aoFiltrar,
  children,
}: {
  filtros: FiltrosEventos
  aoFiltrar: (novos: FiltrosEventos) => void
  children?: ReactNode
}) {
  const lista = useEventos(filtros)
  const trocarFiltros = useTrocarFiltrosEventos(filtros, aoFiltrar)
  return (
    <ListaEmCartao
      separados
      consulta={lista}
      itens={itensDasPaginas(lista.data)}
      chave={(item) => item.id}
      desenhar={(item) => <ItemDoEvento item={item} modo="lista" />}
      vazio={TEXTOS.nenhumEventoEncontrado}
      busca={filtros.busca}
      testID="eventos-lista"
      testIDDeMais="eventos-carregar-mais"
    >
      {children}
      <FiltrosDeEventos filtros={filtros} aoMudar={trocarFiltros} />
    </ListaEmCartao>
  )
}
