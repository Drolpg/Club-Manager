import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import {
  usePodeCriarRecorrencia,
  usePodeCriarSuspensao,
  usePodeRegistrarEntrada,
  useVeCobrancas,
  useVeEntradas,
  useVeLancamentos,
  useVeRecorrencias,
  useVeSaidas,
  useVeSuspensoes,
} from '@/financeiro/acoesGerais'
import { AreaDeLancamentos } from '@/financeiro/AreaDeLancamentos'
import { AreaDeSaidas } from '@/financeiro/AreaDeSaidas'
import { CobrancasGestao, MinhasCobrancas } from '@/financeiro/AreasDeCobrancas'
import {
  SEM_FILTROS_ENTRADAS,
  pessoasDistintas,
  SEM_FILTROS_GESTAO,
  SEM_FILTROS_POR_SITUACAO_E_PESSOA,
  useEntradas,
  useRecorrencias,
  useResumoEntradas,
  useSuspensoes,
  useTrocarFiltrosEntradas,
  type FiltrosCobrancasGestao,
  type FiltrosEntradas,
  type FiltrosPorSituacaoEPessoa,
} from '@/financeiro/consultas'
import {
  FILAS_DA_SAIDA,
  SEM_FILTROS_LANCAMENTOS,
  SEM_FILTROS_SAIDAS,
  type FiltrosLancamentos,
  type FiltrosSaidas,
} from '@/financeiro/consultasDeSaidas'
import { CartaoDeRecorrencia } from '@/financeiro/CartaoDeRecorrencia'
import { CartaoDeSuspensao } from '@/financeiro/CartaoDeSuspensao'
import { mensagemDoErroDaCobranca } from '@/financeiro/erros'
import { FiltrosDeEntradas } from '@/financeiro/FiltrosDeEntradas'
import { FiltrosDeSituacaoEPessoa } from '@/financeiro/FiltrosDeSituacaoEPessoa'
import { ItemDaEntrada } from '@/financeiro/ItemDaEntrada'
import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, FalhaDaLista, Opcoes, Tela, Texto } from '@/ui'

type Opcao = 'minhas' | 'gestao' | 'entradas' | 'recorrencias' | 'suspensoes' | 'saidas' | 'lancamentos'

// "Minhas cobranças" vale para todo usuário ativo; as outras áreas aparecem só pelo que a API devolve em
// GET financeiro/acoes/ (ADR-026). O app não lê cargo, papel de admin nem permissão (RNF-16).
function useOpcoesVisiveis(): { valor: Opcao; rotulo: string }[] {
  const veCobrancas = useVeCobrancas()
  const veEntradas = useVeEntradas()
  const veRecorrencias = useVeRecorrencias()
  const veSuspensoes = useVeSuspensoes()
  const veSaidas = useVeSaidas()
  const veLancamentos = useVeLancamentos()
  const condicionais: { valor: Opcao; rotulo: string; visivel: boolean }[] = [
    { valor: 'gestao', rotulo: TEXTOS.opcaoCobrancas, visivel: veCobrancas },
    { valor: 'saidas', rotulo: TEXTOS.opcaoSaidas, visivel: veSaidas },
    { valor: 'entradas', rotulo: TEXTOS.opcaoEntradas, visivel: veEntradas },
    { valor: 'recorrencias', rotulo: TEXTOS.opcaoRecorrencias, visivel: veRecorrencias },
    { valor: 'suspensoes', rotulo: TEXTOS.opcaoSuspensoes, visivel: veSuspensoes },
    { valor: 'lancamentos', rotulo: TEXTOS.opcaoLancamentos, visivel: veLancamentos },
  ]
  return [
    { valor: 'minhas', rotulo: TEXTOS.opcaoMinhasCobrancas },
    ...condicionais.filter((item) => item.visivel).map(({ valor, rotulo }) => ({ valor, rotulo })),
  ]
}

// Os filtros com que um atalho do painel abre uma área.
interface FiltrosDoAtalho {
  lancamentos?: FiltrosLancamentos
  saidas?: FiltrosSaidas
  gestao?: FiltrosCobrancasGestao
}

const CHAVE_DA_OPCAO: Partial<Record<Opcao, readonly string[]>> = {
  minhas: ['financeiro', 'minhas-cobrancas'],
  gestao: ['financeiro', 'cobrancas'],
  saidas: ['financeiro', 'saidas'],
  lancamentos: ['financeiro', 'lancamentos'],
}

const DATA = /^\d{2}\/\d{2}\/\d{4}$/
const SEM_PARAMETROS = {
  opcao: undefined,
  de: undefined,
  ate: undefined,
  fila: undefined,
  inadimplentes: undefined,
}

// O link é entrada externa: só valores conhecidos viram filtro, e a API confere o acesso de cada lista.
function filtrosDoAtalho(parametros: Partial<Record<string, string | string[]>>): FiltrosDoAtalho {
  const { de, ate, fila, inadimplentes } = parametros
  const periodo = typeof de === 'string' && typeof ate === 'string' && DATA.test(de) && DATA.test(ate)
  const filaConhecida = FILAS_DA_SAIDA.find((item) => item === fila)
  return {
    ...(periodo ? { lancamentos: { ...SEM_FILTROS_LANCAMENTOS, de, ate } } : {}),
    ...(filaConhecida ? { saidas: { ...SEM_FILTROS_SAIDAS, fila: filaConhecida } } : {}),
    ...(inadimplentes === '1' ? { gestao: { ...SEM_FILTROS_GESTAO, inadimplentes: true } } : {}),
  }
}

export default function Financeiro() {
  const opcoes = useOpcoesVisiveis()
  const [opcao, definirOpcao] = useState<Opcao>('minhas')
  const disponivel = opcoes.some((item) => item.valor === opcao)
  const cliente = useQueryClient()
  const parametros = useLocalSearchParams()
  const [atalho, definirAtalho] = useState<{ vez: number; filtros: FiltrosDoAtalho }>({
    vez: 0,
    filtros: {},
  })
  // A opção pedida pelo painel só é aplicada quando as ações gerais a mostram, e uma vez só.
  const pedida = opcoes.find((item) => item.valor === parametros.opcao)?.valor

  useEffect(() => {
    if (!pedida) return
    const chave = CHAVE_DA_OPCAO[pedida]
    // A lista não pode ficar atrás do número que o painel mostrou.
    if (chave) void cliente.invalidateQueries({ queryKey: chave })
    definirOpcao(pedida)
    definirAtalho((atual) => ({ vez: atual.vez + 1, filtros: filtrosDoAtalho(parametros) }))
    router.setParams(SEM_PARAMETROS)
  }, [pedida, parametros, cliente])

  // Trocar de opção à mão descarta os filtros do atalho, para eles não voltarem depois.
  const escolher = (nova: Opcao) => {
    definirOpcao(nova)
    definirAtalho((atual) => ({ ...atual, filtros: {} }))
  }

  // Quando a área escolhida some das ações reconsultadas (por exemplo, depois de um 403), volta ao início.
  useEffect(() => {
    if (!disponivel) definirOpcao('minhas')
  }, [disponivel])

  const opcaoAtiva: Opcao = disponivel ? opcao : 'minhas'

  return (
    <Tela>
      <View style={estilos.topo}>
        <Texto variante="titulo" accessibilityRole="header">
          {TEXTOS.financeiroTitulo}
        </Texto>
        <Opcoes opcoes={opcoes} escolhida={opcaoAtiva} aoEscolher={escolher} prefixo="financeiro" />
      </View>
      <Area key={atalho.vez} opcao={opcaoAtiva} filtros={atalho.filtros} />
    </Tela>
  )
}

function Area({ opcao, filtros }: { opcao: Opcao; filtros: FiltrosDoAtalho }) {
  if (opcao === 'gestao') return <CobrancasGestao filtrosIniciais={filtros.gestao} />
  if (opcao === 'minhas') return <MinhasCobrancas />
  if (opcao === 'entradas') return <Entradas />
  if (opcao === 'recorrencias') return <Recorrencias />
  if (opcao === 'saidas') return <AreaDeSaidas filtrosIniciais={filtros.saidas} />
  if (opcao === 'lancamentos') return <AreaDeLancamentos filtrosIniciais={filtros.lancamentos} />
  return <Suspensoes />
}

function Falha({ erro, aoTentar }: { erro: unknown; aoTentar: () => void }) {
  return <FalhaDaLista mensagem={mensagemDoErroDaCobranca(erro)} aoTentar={aoTentar} />
}

// O resumo vem pronto da API; o app não soma valores nem conta itens (RNF-16). Uma falha dele não trava a
// lista.
function ResumoDeEntradas({ resumo }: { resumo: ReturnType<typeof useResumoEntradas> }) {
  const { tema } = useMarca()
  return (
    <View
      testID="entradas-resumo"
      style={[estilos.resumo, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      {resumo.data && (
        <Texto variante="forte">
          {TEXTOS.totalValidado(reais(resumo.data.total), resumo.data.quantidade)}
        </Texto>
      )}
      {resumo.isError && <Texto variante="erro">{mensagemDoErro(resumo.error)}</Texto>}
    </View>
  )
}

function Entradas() {
  const conectado = useConectado()
  const podeRegistrar = usePodeRegistrarEntrada()
  const [filtros, definirFiltros] = useState<FiltrosEntradas>(SEM_FILTROS_ENTRADAS)
  const lista = useEntradas(filtros)
  const resumo = useResumoEntradas(filtros)
  const trocarFiltros = useTrocarFiltrosEntradas(filtros, definirFiltros)
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const cabecalho = (
    <View style={estilos.cabecalho}>
      {podeRegistrar && (
        <Botao
          rotulo={TEXTOS.novaEntrada}
          aoTocar={() => router.push('/entrada/nova')}
          desabilitado={!conectado}
          testID="entradas-nova"
        />
      )}
      <ResumoDeEntradas resumo={resumo} />
      <FiltrosDeEntradas filtros={filtros} aoMudar={trocarFiltros} />
      {lista.isFetchNextPageError && <Texto variante="erro">{mensagemDoErro(lista.error)}</Texto>}
    </View>
  )

  if (lista.isError && !lista.data) {
    return (
      <View style={estilos.lista}>
        {cabecalho}
        <Falha erro={lista.error} aoTentar={() => void lista.refetch()} />
      </View>
    )
  }

  return (
    <FlatList
      testID="entradas-lista"
      data={itens}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl
          refreshing={lista.isRefetching}
          onRefresh={() => {
            void lista.refetch()
            void resumo.refetch()
          }}
        />
      }
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={lista.data ? <Texto>{TEXTOS.nenhumaEntrada}</Texto> : undefined}
      ListFooterComponent={
        lista.hasNextPage ? (
          <Botao
            rotulo={TEXTOS.carregarMais}
            variante="secundario"
            aoTocar={() => void lista.fetchNextPage()}
            desabilitado={!conectado || lista.isFetchingNextPage}
            testID="entradas-carregar-mais"
          />
        ) : undefined
      }
      renderItem={({ item }) => <ItemDaEntrada item={item} />}
    />
  )
}

// A lista sem filtro de pessoa, no mesmo estado de ativas ou todas, dá as pessoas do filtro (RNF-12).
function Recorrencias() {
  const conectado = useConectado()
  const podeCriar = usePodeCriarRecorrencia()
  const [filtros, definirFiltros] = useState<FiltrosPorSituacaoEPessoa>(SEM_FILTROS_POR_SITUACAO_E_PESSOA)
  const [aviso, definirAviso] = useState<string | null>(null)
  const semPessoa = useRecorrencias({ ...filtros, pessoaId: null })
  const lista = useRecorrencias(filtros)
  const pessoas = pessoasDistintas((semPessoa.data ?? []).map((item) => item.devedor))
  const cabecalho = (
    <View style={estilos.cabecalho}>
      {podeCriar && (
        <Botao
          rotulo={TEXTOS.novaRecorrencia}
          aoTocar={() => router.push('/recorrencia/nova')}
          desabilitado={!conectado}
          testID="recorrencias-nova"
        />
      )}
      {aviso && <Texto variante="forte">{aviso}</Texto>}
      <FiltrosDeSituacaoEPessoa
        filtros={filtros}
        pessoas={pessoas}
        consultaDasPessoas={semPessoa}
        rotuloEmVigor={TEXTOS.opcaoAtivas}
        prefixo="recorrencias"
        aoMudar={definirFiltros}
      />
    </View>
  )

  if (lista.isError && !lista.data) {
    return (
      <View style={estilos.lista}>
        {cabecalho}
        <Falha erro={lista.error} aoTentar={() => void lista.refetch()} />
      </View>
    )
  }

  return (
    <FlatList
      testID="recorrencias-lista"
      data={lista.data ?? []}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl
          refreshing={lista.isRefetching}
          onRefresh={() => {
            void lista.refetch()
            void semPessoa.refetch()
          }}
        />
      }
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={lista.data ? <Texto>{TEXTOS.nenhumaRecorrencia}</Texto> : undefined}
      renderItem={({ item }) => (
        <CartaoDeRecorrencia item={item} aoAtualizar={() => definirAviso(TEXTOS.recorrenciaAtualizada)} />
      )}
    />
  )
}

// Mesmo padrão de Recorrências: as pessoas do filtro vêm da lista sem filtro de pessoa (RNF-12).
function Suspensoes() {
  const conectado = useConectado()
  const podeCriar = usePodeCriarSuspensao()
  const [filtros, definirFiltros] = useState<FiltrosPorSituacaoEPessoa>(SEM_FILTROS_POR_SITUACAO_E_PESSOA)
  const [aviso, definirAviso] = useState<string | null>(null)
  const semPessoa = useSuspensoes({ ...filtros, pessoaId: null })
  const lista = useSuspensoes(filtros)
  const pessoas = pessoasDistintas((semPessoa.data ?? []).map((item) => item.diretor))
  const cabecalho = (
    <View style={estilos.cabecalho}>
      {podeCriar && (
        <Botao
          rotulo={TEXTOS.novaSuspensao}
          aoTocar={() => router.push('/suspensao/nova')}
          desabilitado={!conectado}
          testID="suspensoes-nova"
        />
      )}
      {aviso && <Texto variante="forte">{aviso}</Texto>}
      <FiltrosDeSituacaoEPessoa
        filtros={filtros}
        pessoas={pessoas}
        consultaDasPessoas={semPessoa}
        rotuloEmVigor={TEXTOS.opcaoVigentes}
        prefixo="suspensoes"
        aoMudar={definirFiltros}
      />
    </View>
  )

  if (lista.isError && !lista.data) {
    return (
      <View style={estilos.lista}>
        {cabecalho}
        <Falha erro={lista.error} aoTentar={() => void lista.refetch()} />
      </View>
    )
  }

  return (
    <FlatList
      testID="suspensoes-lista"
      data={lista.data ?? []}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl
          refreshing={lista.isRefetching}
          onRefresh={() => {
            void lista.refetch()
            void semPessoa.refetch()
          }}
        />
      }
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={lista.data ? <Texto>{TEXTOS.nenhumaSuspensao}</Texto> : undefined}
      renderItem={({ item }) => (
        <CartaoDeSuspensao item={item} aoAtualizar={() => definirAviso(TEXTOS.suspensaoAtualizada)} />
      )}
    />
  )
}

const estilos = StyleSheet.create({
  topo: { paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  lista: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, gap: 12 },
  cabecalho: { gap: 8, marginBottom: 4 },
  resumo: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
})
