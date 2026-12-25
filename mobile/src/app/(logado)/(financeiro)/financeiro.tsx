import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import {
  useVeCobrancas,
  useVeEntradas,
  useVeLancamentos,
  useVeRecorrencias,
  useVeSaidas,
  useVeSuspensoes,
} from '@/financeiro/acoesGerais'
import { AreaDeEntradas } from '@/financeiro/AreaDeEntradas'
import { AreaDeLancamentos } from '@/financeiro/AreaDeLancamentos'
import { AreaDeSaidas } from '@/financeiro/AreaDeSaidas'
import { CobrancasGestao, MinhasCobrancas } from '@/financeiro/AreasDeCobrancas'
import { AreaDeRecorrencias, AreaDeSuspensoes } from '@/financeiro/AreasPorPessoa'
import {
  SEM_FILTROS_ENTRADAS,
  SEM_FILTROS_GESTAO,
  SEM_FILTROS_MINHAS,
  SEM_FILTROS_POR_SITUACAO_E_PESSOA,
  SITUACOES_DA_COBRANCA,
  SITUACOES_DA_ENTRADA,
  type FiltrosCobrancasGestao,
  type FiltrosEntradas,
  type FiltrosMinhasCobrancas,
  type FiltrosPorSituacaoEPessoa,
} from '@/financeiro/consultas'
import {
  FILAS_DA_SAIDA,
  SEM_FILTROS_LANCAMENTOS,
  SEM_FILTROS_SAIDAS,
  type FiltrosLancamentos,
  type FiltrosSaidas,
} from '@/financeiro/consultasDeSaidas'
import { TEXTOS } from '@/textos'
import { Opcoes, Tela, Texto } from '@/ui'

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

// Os filtros de cada área.
interface Filtros {
  minhas: FiltrosMinhasCobrancas
  gestao: FiltrosCobrancasGestao
  entradas: FiltrosEntradas
  recorrencias: FiltrosPorSituacaoEPessoa
  suspensoes: FiltrosPorSituacaoEPessoa
  saidas: FiltrosSaidas
  lancamentos: FiltrosLancamentos
}

const SEM_FILTROS: Filtros = {
  minhas: SEM_FILTROS_MINHAS,
  gestao: SEM_FILTROS_GESTAO,
  entradas: SEM_FILTROS_ENTRADAS,
  recorrencias: SEM_FILTROS_POR_SITUACAO_E_PESSOA,
  suspensoes: SEM_FILTROS_POR_SITUACAO_E_PESSOA,
  saidas: SEM_FILTROS_SAIDAS,
  lancamentos: SEM_FILTROS_LANCAMENTOS,
}

const CHAVE_DA_OPCAO: Partial<Record<Opcao, readonly string[]>> = {
  minhas: ['financeiro', 'minhas-cobrancas'],
  gestao: ['financeiro', 'cobrancas'],
  entradas: ['financeiro', 'entradas'],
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
  situacao: undefined,
}

// O link é entrada externa: só valores conhecidos viram filtro, e a API confere o acesso de cada lista.
function filtrosDoAtalho(parametros: Partial<Record<string, string | string[]>>): Partial<Filtros> {
  const { de, ate, fila, inadimplentes, situacao } = parametros
  const periodo = typeof de === 'string' && typeof ate === 'string' && DATA.test(de) && DATA.test(ate)
  const daCobranca = SITUACOES_DA_COBRANCA.find((item) => item === situacao)
  const daEntrada = SITUACOES_DA_ENTRADA.find((item) => item === situacao)
  const filaConhecida = FILAS_DA_SAIDA.find((item) => item === fila)
  return {
    ...(periodo ? { lancamentos: { ...SEM_FILTROS_LANCAMENTOS, de, ate } } : {}),
    ...(filaConhecida ? { saidas: { ...SEM_FILTROS_SAIDAS, fila: filaConhecida } } : {}),
    ...(inadimplentes === '1' || daCobranca
      ? {
          gestao: {
            ...SEM_FILTROS_GESTAO,
            inadimplentes: inadimplentes === '1',
            situacao: daCobranca ?? null,
          },
        }
      : {}),
    ...(daEntrada ? { entradas: { ...SEM_FILTROS_ENTRADAS, situacao: daEntrada } } : {}),
  }
}

export default function Financeiro() {
  const opcoes = useOpcoesVisiveis()
  const [opcao, definirOpcao] = useState<Opcao>('minhas')
  const disponivel = opcoes.some((item) => item.valor === opcao)
  const cliente = useQueryClient()
  const parametros = useLocalSearchParams()
  // Ficam aqui, e não em cada lista, para continuarem valendo depois de passar por outra opção.
  const [filtros, definirFiltros] = useState(SEM_FILTROS)
  const [atalho, definirAtalho] = useState<{ vez: number; filtros: Partial<Filtros> }>({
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
    const doAtalho = filtrosDoAtalho(parametros)
    definirAtalho((atual) => ({ vez: atual.vez + 1, filtros: doAtalho }))
    definirFiltros((atuais) => ({ ...atuais, [pedida]: doAtalho[pedida] ?? SEM_FILTROS[pedida] }))
    router.setParams(SEM_PARAMETROS)
  }, [pedida, parametros, cliente])

  // Trocar de opção à mão guarda o que a pessoa filtrou, mas não o que veio pronto de um atalho.
  const escolher = (nova: Opcao) => {
    const doAtalho = atalho.filtros[opcao]
    if (doAtalho && filtros[opcao] === doAtalho) {
      definirFiltros({ ...filtros, [opcao]: SEM_FILTROS[opcao] })
    }
    definirOpcao(nova)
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
      <Area
        key={atalho.vez}
        opcao={opcaoAtiva}
        filtros={filtros}
        aoFiltrar={(area, novos) => definirFiltros((atuais) => ({ ...atuais, [area]: novos }))}
      />
    </Tela>
  )
}

function Area({
  opcao,
  filtros,
  aoFiltrar,
}: {
  opcao: Opcao
  filtros: Filtros
  aoFiltrar: <Qual extends Opcao>(area: Qual, novos: Filtros[Qual]) => void
}) {
  const props = <Qual extends Opcao>(area: Qual) => ({
    filtros: filtros[area],
    aoFiltrar: (novos: Filtros[Qual]) => aoFiltrar(area, novos),
  })
  if (opcao === 'gestao') return <CobrancasGestao {...props('gestao')} />
  if (opcao === 'minhas') return <MinhasCobrancas {...props('minhas')} />
  if (opcao === 'entradas') return <AreaDeEntradas {...props('entradas')} />
  if (opcao === 'recorrencias') return <AreaDeRecorrencias {...props('recorrencias')} />
  if (opcao === 'saidas') return <AreaDeSaidas {...props('saidas')} />
  if (opcao === 'lancamentos') return <AreaDeLancamentos {...props('lancamentos')} />
  return <AreaDeSuspensoes {...props('suspensoes')} />
}

const estilos = StyleSheet.create({ topo: { paddingHorizontal: 16, paddingTop: 8, gap: 10 } })
