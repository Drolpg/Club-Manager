import Ionicons from '@expo/vector-icons/Ionicons'
import { router, Tabs } from 'expo-router'
import { useEffect, type ComponentProps } from 'react'

import { useAcoesGerais, VER_SOLICITACOES } from '@/aprovacoes/acoesGerais'
import { useAcoesGeraisComunicacao } from '@/documentos/acoesGerais'
import { useAcoesGeraisEventos } from '@/eventos/acoesGerais'
import { useAcoesGeraisFinanceiro } from '@/financeiro/acoesGerais'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES } from '@/marca/tema'
import { numeroDaAba, useResumo } from '@/notificacoes/caixa'
import { useNotificacoes } from '@/notificacoes/ProvedorDeNotificacoes'
import { TEXTOS } from '@/textos'

// O lugar único das abas. As áreas dos marcos seguintes entram aqui. Nenhuma depende de cargo ou papel
// (RNF-12, RNF-16): a de aprovações aparece só pelo que a API informa nas ações gerais (ADR-026).
type Icone = ComponentProps<typeof Ionicons>['name']

const ABAS: readonly { nome: string; rotulo: string; icone: Icone; testID: string }[] = [
  { nome: 'index', rotulo: TEXTOS.abaInicio, icone: 'home-outline', testID: 'aba-inicio' },
  {
    nome: 'aprovacoes',
    rotulo: TEXTOS.abaAprovacoes,
    icone: 'checkbox-outline',
    testID: 'aba-aprovacoes',
  },
  {
    nome: 'financeiro',
    rotulo: TEXTOS.abaFinanceiro,
    icone: 'wallet-outline',
    testID: 'aba-financeiro',
  },
  {
    nome: 'notificacoes',
    rotulo: TEXTOS.abaNotificacoes,
    icone: 'notifications-outline',
    testID: 'aba-notificacoes',
  },
  { nome: 'mais', rotulo: TEXTOS.abaMais, icone: 'ellipsis-horizontal', testID: 'aba-mais' },
]

export default function AreaLogada() {
  const { tema } = useMarca()
  // O número de não lidas; se a leitura falhar, a aba fica sem número, sem texto de erro.
  const naoLidas = useResumo().data?.nao_lidas ?? 0
  // As quatro consultas base de ações gerais ficam no layout logado (entrada, foco e rede, ADR-026).
  // Escondida, a aba continua sendo uma rota: o destino da notificação a alcança, e a API decide o acesso.
  const veSolicitacoes = useAcoesGerais().data?.acoes.includes(VER_SOLICITACOES) ?? false
  useAcoesGeraisFinanceiro()
  useAcoesGeraisEventos()
  useAcoesGeraisComunicacao()
  // Um toque no push só é aberto aqui, com a sessão confirmada: o fluxo é o mesmo da caixa (RF-160).
  const { toqueEmEspera, atenderToque } = useNotificacoes()
  useEffect(() => {
    if (!toqueEmEspera) return
    atenderToque()
    router.push({ pathname: '/notificacoes/[id]', params: { id: toqueEmEspera, origem: 'push' } })
  }, [toqueEmEspera, atenderToque])
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tema.marcaPrimaria,
        tabBarInactiveTintColor: tema.textoSuave,
        tabBarStyle: { backgroundColor: tema.superficie, borderTopColor: tema.borda },
        tabBarLabelStyle: { fontFamily: FONTES.textoForte },
      }}
    >
      {ABAS.map((aba) => (
        <Tabs.Screen
          key={aba.nome}
          name={aba.nome}
          options={{
            title: aba.rotulo,
            ...(aba.nome === 'aprovacoes' && !veSolicitacoes ? { href: null } : {}),
            tabBarAccessibilityLabel:
              aba.nome === 'notificacoes' && naoLidas > 0 ? TEXTOS.naoLidas(naoLidas) : aba.rotulo,
            tabBarBadge: aba.nome === 'notificacoes' ? numeroDaAba(naoLidas) : undefined,
            tabBarButtonTestID: aba.testID,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name={aba.icone} color={String(color)} size={size} testID={`${aba.testID}-icone`} />
            ),
          }}
        />
      ))}
    </Tabs>
  )
}
