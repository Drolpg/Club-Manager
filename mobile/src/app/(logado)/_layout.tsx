import { Tabs } from 'expo-router'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES } from '@/marca/tema'
import { TEXTOS } from '@/textos'

// O lugar único das abas. As áreas dos marcos seguintes entram aqui; neste marco, todo usuário ativo vê as
// mesmas abas, sem condição por cargo ou papel (RNF-12, RNF-16).
const ABAS: readonly { nome: string; rotulo: string; testID: string }[] = [
  { nome: 'index', rotulo: TEXTOS.abaInicio, testID: 'aba-inicio' },
  { nome: 'mais', rotulo: TEXTOS.abaMais, testID: 'aba-mais' },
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
        // Sem ícones por ora: só o rótulo, maior e centrado.
        tabBarLabelStyle: { fontFamily: FONTES.textoForte, fontSize: 14 },
        tabBarIconStyle: { display: 'none' },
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
          }}
        />
      ))}
    </Tabs>
  )
}
