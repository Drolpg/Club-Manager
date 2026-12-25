import { router } from 'expo-router'

import { mudou } from '@/envio/descarte'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, GrupoDeBotoes, itensDasPaginas, ListaEmCartao, Texto } from '@/ui'

import { usePedeGasto } from './acoesGerais'
import type { PropsDaArea } from './consultas'
import {
  SEM_FILTROS_SAIDAS,
  useCaixaDaGestao,
  useSaidas,
  useTrocarFiltrosSaidas,
  type FiltrosSaidas,
} from './consultasDeSaidas'
import { DestaqueDoCaixa } from './DestaqueDoCaixa'
import { FiltrosDeSaidas } from './FiltrosDeSaidas'
import { ItemDaSaida } from './ItemDaSaida'

function Caixa({ caixa }: { caixa: ReturnType<typeof useCaixaDaGestao> }) {
  if (caixa.data) return <DestaqueDoCaixa visao={caixa.data} />
  // Uma falha só do caixa não esconde a lista.
  if (caixa.isError) return <Texto variante="erro">{mensagemDoErro(caixa.error)}</Texto>
  return null
}

// Área "Saídas" da aba Financeiro (RF-165): aparece só pelas ações gerais da API (ADR-026).
export function AreaDeSaidas({ filtros, aoFiltrar }: PropsDaArea<FiltrosSaidas>) {
  const pedeGasto = usePedeGasto()
  const lista = useSaidas(filtros)
  const caixa = useCaixaDaGestao()
  const trocarFiltros = useTrocarFiltrosSaidas(filtros, aoFiltrar)
  return (
    <ListaEmCartao
      consulta={lista}
      itens={itensDasPaginas(lista.data)}
      chave={(item) => item.id}
      desenhar={(item, posicao) => <ItemDaSaida item={item} {...posicao} />}
      vazio={TEXTOS.nenhumaSaida}
      orientacao={
        filtros.fila !== 'todas'
          ? TEXTOS.orientacoes.outraFila
          : pedeGasto
            ? TEXTOS.orientacoes.pedirGasto
            : TEXTOS.orientacoes.saidas
      }
      // "Limpar filtros" mantém a fila: ela não conta.
      filtrada={mudou(filtros, { ...SEM_FILTROS_SAIDAS, fila: filtros.fila })}
      busca={filtros.busca}
      aoAtualizar={() => void caixa.refetch()}
      testID="saidas-lista"
      testIDDeMais="saidas-carregar-mais"
    >
      <FiltrosDeSaidas filtros={filtros} aoMudar={trocarFiltros}>
        <Caixa caixa={caixa} />
        <GrupoDeBotoes>
          {pedeGasto && (
            <Botao
              rotulo={TEXTOS.pedirGasto}
              aoTocar={() => router.push('/gasto/novo')}
              testID="saidas-pedir-gasto"
            />
          )}
          <Botao
            rotulo={TEXTOS.estornosRegistrados}
            variante="secundario"
            aoTocar={() => router.push('/estornos')}
            testID="saidas-estornos"
          />
        </GrupoDeBotoes>
      </FiltrosDeSaidas>
    </ListaEmCartao>
  )
}
