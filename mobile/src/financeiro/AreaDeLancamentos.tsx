
import { mudou } from '@/envio/descarte'
import { errosPorCampo, TEXTOS } from '@/textos'
import { itensDasPaginas, ListaEmCartao } from '@/ui'

import type { PropsDaArea } from './consultas'
import {
  SEM_FILTROS_LANCAMENTOS,
  useLancamentos,
  useTrocarFiltrosLancamentos,
  type FiltrosLancamentos,
} from './consultasDeSaidas'
import { FiltrosDeLancamentos } from './FiltrosDeLancamentos'
import { ItemDoLancamento } from './ItemDoLancamento'

// Área "Lançamentos" da aba Financeiro (RF-104, RF-168): cobranças, entradas, saídas e estornos, com o
// valor e o sinal que a API manda.
export function AreaDeLancamentos({ filtros, aoFiltrar }: PropsDaArea<FiltrosLancamentos>) {
  const lista = useLancamentos(filtros)
  const trocarFiltros = useTrocarFiltrosLancamentos(filtros, aoFiltrar)
  const campos = errosPorCampo(lista.error)
  const filtrada = mudou(filtros, SEM_FILTROS_LANCAMENTOS)
  // A lista fica montada também no erro, para o painel de filtros continuar aberto com o erro do campo.
  return (
    <ListaEmCartao
      consulta={lista}
      itens={itensDasPaginas(lista.data)}
      chave={(item) => `${item.tipo}:${item.id}`}
      desenhar={(item, posicao) => <ItemDoLancamento item={item} {...posicao} />}
      vazio={filtrada ? TEXTOS.nenhumLancamento : TEXTOS.nenhumLancamentoAinda}
      orientacao={TEXTOS.orientacoes.lancamentos}
      filtrada={filtrada}
      busca={filtros.busca}
      testID="lancamentos-lista"
      testIDDeMais="lancamentos-carregar-mais"
    >
      <FiltrosDeLancamentos
        filtros={filtros}
        aoMudar={trocarFiltros}
        errosDoPeriodo={{ de: campos.de, ate: campos.ate }}
      />
    </ListaEmCartao>
  )
}
