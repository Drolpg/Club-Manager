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
import { SEM_FILTROS_GESTAO, type FiltrosCobrancasGestao } from '@/financeiro/consultas'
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
    <Tela naAba>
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
  if (opcao === 'entradas') return <AreaDeEntradas />
  if (opcao === 'recorrencias') return <AreaDeRecorrencias />
  if (opcao === 'saidas') return <AreaDeSaidas filtrosIniciais={filtros.saidas} />
  if (opcao === 'lancamentos') return <AreaDeLancamentos filtrosIniciais={filtros.lancamentos} />
  return <AreaDeSuspensoes />
}

const estilos = StyleSheet.create({ topo: { paddingHorizontal: 16, paddingTop: 8, gap: 10 } })
