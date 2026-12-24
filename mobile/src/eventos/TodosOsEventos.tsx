import { useState } from 'react'

import { TEXTOS } from '@/textos'
import { itensDasPaginas, ListaEmCartao } from '@/ui'

import { SEM_FILTROS_EVENTOS, useEventos, useTrocarFiltrosEventos, type FiltrosEventos } from './consultas'
import { FiltrosDeEventos } from './FiltrosDeEventos'
import { ItemDoEvento } from './ItemDoEvento'

// Todos os eventos, em qualquer situação, do mais novo para o mais antigo (RF-090; RN-021).
export function TodosOsEventos() {
  const [filtros, definirFiltros] = useState<FiltrosEventos>(SEM_FILTROS_EVENTOS)
  const lista = useEventos(filtros)
  const trocarFiltros = useTrocarFiltrosEventos(filtros, definirFiltros)
  return (
    <ListaEmCartao
      separados
      consulta={lista}
      itens={itensDasPaginas(lista.data)}
      chave={(item) => item.id}
      desenhar={(item) => <ItemDoEvento item={item} modo="lista" />}
      vazio={TEXTOS.nenhumEventoEncontrado}
      testID="eventos-lista"
      testIDDeMais="eventos-carregar-mais"
    >
      <FiltrosDeEventos filtros={filtros} aoMudar={trocarFiltros} />
    </ListaEmCartao>
  )
}
