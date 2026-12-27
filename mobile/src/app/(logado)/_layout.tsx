import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router'
import type { ComponentProps } from 'react'

import { AvisoDoLinkRecebido } from '@/acesso/AvisoDoLinkRecebido'
import { useAcoesGerais, VER_SOLICITACOES } from '@/aprovacoes/acoesGerais'
import { useAcoesGeraisComunicacao } from '@/documentos/acoesGerais'
import { ProvedorDoDescarte } from '@/envio/descarte'
import { useAcoesGeraisEventos } from '@/eventos/acoesGerais'
import { useAcoesGeraisFinanceiro } from '@/financeiro/acoesGerais'
import { AvisoDeEstiloDesativado } from '@/marca/AvisoDeEstiloDesativado'
import { numeroDaAba, useResumo } from '@/notificacoes/caixa'
import { TEXTOS } from '@/textos'
import { BarraDeAbas } from '@/ui'

// O lugar único das abas. Cada uma é um grupo com a sua pilha, e a barra fica em toda tela com sessão.
// Nenhuma depende de cargo ou papel (RNF-12, RNF-16): a de aprovações aparece só pelo que a API informa nas
// ações gerais (ADR-026).
type Icone = ComponentProps<typeof Ionicons>['name']

// O ícone é de contorno em todas: a aba ativa se vê pelo traço, pelo peso do nome e pela cor.
// O grupo do Início se chama "abertura" de propósito: um link com o app fechado serve a qualquer aba, e o
// roteador fica com o primeiro grupo em ordem alfabética. A de aprovações não serve: pode estar escondida.
const ABAS: readonly { nome: string; rotulo: string; icone: Icone; testID: string }[] = [
  { nome: '(abertura)', rotulo: TEXTOS.abaInicio, icone: 'home-outline', testID: 'aba-inicio' },
  {
    nome: '(aprovacoes)',
    rotulo: TEXTOS.abaAprovacoes,
    icone: 'checkbox-outline',
    testID: 'aba-aprovacoes',
  },
  {
    nome: '(financeiro)',
    rotulo: TEXTOS.abaFinanceiro,
    icone: 'wallet-outline',
    testID: 'aba-financeiro',
  },
  {
    nome: '(avisos)',
    rotulo: TEXTOS.abaNotificacoes,
    icone: 'notifications-outline',
    testID: 'aba-notificacoes',
  },
  {
    nome: '(mais)',
    rotulo: TEXTOS.abaMais,
    icone: 'ellipsis-horizontal',
    testID: 'aba-mais',
  },
]

// Sem endereço que diga a aba, vale o Início; o voltar do Android, na raiz de outra aba, também leva a ele.
export const unstable_settings = { anchor: '(abertura)' }

export default function AreaLogada() {
  // O número de não lidas; se a leitura falhar, a aba fica sem número, sem texto de erro.
  const naoLidas = useResumo().data?.nao_lidas ?? 0
  // As quatro consultas base de ações gerais ficam no layout logado (entrada, foco e rede, ADR-026).
  // Escondida, a aba continua sendo uma rota: o destino da notificação a alcança, e a API decide o acesso.
  const veSolicitacoes = useAcoesGerais().data?.acoes.includes(VER_SOLICITACOES) ?? false
  useAcoesGeraisFinanceiro()
  useAcoesGeraisEventos()
  useAcoesGeraisComunicacao()
  return (
    <ProvedorDoDescarte>
      <Tabs
        tabBar={(props) => <BarraDeAbas {...props} ocultas={veSolicitacoes ? [] : ['(aprovacoes)']} />}
        screenOptions={{ headerShown: false }}
        backBehavior="initialRoute"
      >
        {ABAS.map((aba) => (
          <Tabs.Screen
            key={aba.nome}
            name={aba.nome}
            options={{
              title: aba.rotulo,
              ...(aba.nome === '(aprovacoes)' && !veSolicitacoes ? { href: null } : {}),
              tabBarAccessibilityLabel:
                aba.nome === '(avisos)' && naoLidas > 0 ? TEXTOS.naoLidas(naoLidas) : aba.rotulo,
              tabBarBadge: aba.nome === '(avisos)' ? numeroDaAba(naoLidas) : undefined,
              tabBarButtonTestID: aba.testID,
              tabBarIcon: ({ color, size }) => (
                <Ionicons
                  name={aba.icone}
                  color={String(color)}
                  size={size}
                  testID={`${aba.testID}-icone`}
                />
              ),
            }}
          />
        ))}
      </Tabs>
      <AvisoDeEstiloDesativado />
      <AvisoDoLinkRecebido />
    </ProvedorDoDescarte>
  )
}
