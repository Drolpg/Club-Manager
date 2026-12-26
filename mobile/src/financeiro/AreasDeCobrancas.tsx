import { router } from 'expo-router'
import type { ReactNode } from 'react'

import { mudou } from '@/envio/descarte'
import { useProximaCobranca } from '@/painel/consultas'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, itensDasPaginas, ListaEmCartao } from '@/ui'

import { usePodeCriarCobranca, usePodeCriarLote } from './acoesGerais'
import {
  SEM_FILTROS_GESTAO,
  SEM_FILTROS_MINHAS,
  useCobrancas,
  useMinhasCobrancas,
  useTrocarFiltrosGestao,
  useTrocarFiltrosMinhas,
  type FiltrosCobrancasGestao,
  type FiltrosMinhasCobrancas,
  type PropsDaArea,
} from './consultas'
import { DestaqueDaProxima } from './DestaqueDaProxima'
import { mensagemDoErroDaCobranca } from './erros'
import { FiltrosGestao, FiltrosMinhas } from './FiltrosDeCobrancas'
import { ItemDaCobranca } from './ItemDaCobranca'

// As cobranças do próprio usuário, com a próxima a vencer em destaque.
export function MinhasCobrancas({ filtros, aoFiltrar }: PropsDaArea<FiltrosMinhasCobrancas>) {
  const lista = useMinhasCobrancas(filtros)
  const trocarFiltros = useTrocarFiltrosMinhas(filtros, aoFiltrar)
  const proxima = useProximaCobranca()
  return (
    <ListaDeCobrancas
      lista={lista}
      aoAtualizar={proxima.atualizar}
      mostrarDevedor={false}
      orientacao={TEXTOS.orientacoes.minhasCobrancas}
      filtrada={mudou(filtros, SEM_FILTROS_MINHAS)}
      testID="minhas-cobrancas-lista"
      testIDDeMais="minhas-cobrancas-carregar-mais"
    >
      {proxima.dados && <DestaqueDaProxima proxima={proxima.dados} />}
      <FiltrosMinhas filtros={filtros} aoMudar={trocarFiltros} />
    </ListaDeCobrancas>
  )
}

export function CobrancasGestao({ filtros, aoFiltrar }: PropsDaArea<FiltrosCobrancasGestao>) {
  const conectado = useConectado()
  const podeCriar = usePodeCriarCobranca()
  const podeCriarLote = usePodeCriarLote()
  const lista = useCobrancas(filtros)
  const trocarFiltros = useTrocarFiltrosGestao(filtros, aoFiltrar)
  return (
    <ListaDeCobrancas
      lista={lista}
      mostrarDevedor
      orientacao={podeCriar ? TEXTOS.orientacoes.criarCobranca : TEXTOS.orientacoes.cobrancas}
      filtrada={mudou(filtros, SEM_FILTROS_GESTAO)}
      busca={filtros.busca}
      testID="cobrancas-gestao-lista"
      testIDDeMais="cobrancas-carregar-mais"
    >
      {podeCriar && (
        <Botao
          rotulo={TEXTOS.novaCobranca}
          aoTocar={() => router.push('/cobranca/nova')}
          desabilitado={!conectado}
          testID="cobrancas-nova"
        />
      )}
      {podeCriarLote && (
        <Botao
          rotulo={TEXTOS.cobrancaEmLote}
          variante="secundario"
          aoTocar={() => router.push('/cobranca/lote')}
          desabilitado={!conectado}
          testID="cobrancas-lote"
        />
      )}
      <FiltrosGestao filtros={filtros} aoMudar={trocarFiltros} />
    </ListaDeCobrancas>
  )
}

interface Props {
  lista: ReturnType<typeof useMinhasCobrancas> | ReturnType<typeof useCobrancas>
  aoAtualizar?: () => void
  mostrarDevedor: boolean
  orientacao: string
  filtrada: boolean
  busca?: string
  children: ReactNode
  testID: string
  testIDDeMais: string
}

// Um cartão só com uma linha por cobrança, 20 por vez.
function ListaDeCobrancas({ lista, mostrarDevedor, ...resto }: Props) {
  return (
    <ListaEmCartao
      consulta={lista}
      itens={itensDasPaginas(lista.data)}
      chave={(item) => item.id}
      desenhar={(item, posicao) => (
        <ItemDaCobranca item={item} mostrarDevedor={mostrarDevedor} {...posicao} />
      )}
      vazio={TEXTOS.nenhumaCobranca}
      textoDoErro={mensagemDoErroDaCobranca}
      {...resto}
    />
  )
}
