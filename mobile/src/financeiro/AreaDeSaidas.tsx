import { router } from 'expo-router'
import { useState } from 'react'

import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, GrupoDeBotoes, itensDasPaginas, ListaEmCartao, Texto } from '@/ui'

import { usePedeGasto } from './acoesGerais'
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
export function AreaDeSaidas({
  filtrosIniciais = SEM_FILTROS_SAIDAS,
}: {
  filtrosIniciais?: FiltrosSaidas
}) {
  const pedeGasto = usePedeGasto()
  const [filtros, definirFiltros] = useState<FiltrosSaidas>(filtrosIniciais)
  const lista = useSaidas(filtros)
  const caixa = useCaixaDaGestao()
  const trocarFiltros = useTrocarFiltrosSaidas(filtros, definirFiltros)
  return (
    <ListaEmCartao
      consulta={lista}
      itens={itensDasPaginas(lista.data)}
      chave={(item) => item.id}
      desenhar={(item, posicao) => <ItemDaSaida item={item} {...posicao} />}
      vazio={TEXTOS.nenhumaSaida}
      aoAtualizar={() => void caixa.refetch()}
      testID="saidas-lista"
      testIDDeMais="saidas-carregar-mais"
    >
      <Caixa caixa={caixa} />
      <GrupoDeBotoes>
        {pedeGasto && (
          <Botao
            rotulo={TEXTOS.pedirGasto}
            variante="secundario"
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
      <FiltrosDeSaidas filtros={filtros} aoMudar={trocarFiltros} />
    </ListaEmCartao>
  )
}
