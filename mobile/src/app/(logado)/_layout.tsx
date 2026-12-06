import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router'
import type { ComponentProps } from 'react'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES } from '@/marca/tema'
import { TEXTOS } from '@/textos'

// O lugar único das abas. As áreas dos marcos seguintes entram aqui; neste marco, todo usuário ativo vê as
// mesmas abas, sem condição por cargo ou papel (RNF-12, RNF-16).
type Icone = ComponentProps<typeof Ionicons>['name']

const ABAS: readonly { nome: string; rotulo: string; icone: Icone; testID: string }[] = [
  { nome: 'index', rotulo: TEXTOS.abaInicio, icone: 'home-outline', testID: 'aba-inicio' },
  { nome: 'mais', rotulo: TEXTOS.abaMais, icone: 'ellipsis-horizontal', testID: 'aba-mais' },
]

export default function AreaLogada() {
  const { tema } = useMarca()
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
            tabBarAccessibilityLabel: aba.rotulo,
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
