import { router } from 'expo-router'
import { useState, type ReactNode } from 'react'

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
} from './consultas'
import { DestaqueDaProxima } from './DestaqueDaProxima'
import { mensagemDoErroDaCobranca } from './erros'
import { FiltrosGestao, FiltrosMinhas } from './FiltrosDeCobrancas'
import { ItemDaCobranca } from './ItemDaCobranca'

// As cobranças do próprio usuário, com a próxima a vencer em destaque.
export function MinhasCobrancas() {
  const [filtros, definirFiltros] = useState<FiltrosMinhasCobrancas>(SEM_FILTROS_MINHAS)
  const lista = useMinhasCobrancas(filtros)
  const trocarFiltros = useTrocarFiltrosMinhas(filtros, definirFiltros)
  const proxima = useProximaCobranca()
  return (
    <ListaDeCobrancas
      lista={lista}
      aoAtualizar={proxima.atualizar}
      mostrarDevedor={false}
      testID="minhas-cobrancas-lista"
      testIDDeMais="minhas-cobrancas-carregar-mais"
    >
      {proxima.dados && <DestaqueDaProxima proxima={proxima.dados} />}
      <FiltrosMinhas filtros={filtros} aoMudar={trocarFiltros} />
    </ListaDeCobrancas>
  )
}

export function CobrancasGestao({
  filtrosIniciais = SEM_FILTROS_GESTAO,
}: {
  filtrosIniciais?: FiltrosCobrancasGestao
}) {
  const conectado = useConectado()
  const podeCriar = usePodeCriarCobranca()
  const podeCriarLote = usePodeCriarLote()
  const [filtros, definirFiltros] = useState<FiltrosCobrancasGestao>(filtrosIniciais)
  const lista = useCobrancas(filtros)
  const trocarFiltros = useTrocarFiltrosGestao(filtros, definirFiltros)
  return (
    <ListaDeCobrancas
      lista={lista}
      mostrarDevedor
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
