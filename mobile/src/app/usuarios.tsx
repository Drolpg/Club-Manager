import { router } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, ScrollView, StyleSheet } from 'react-native'

import { useAoRecusar } from '@/administracao/acoesGerais'
import { ResumoDoUsuario } from '@/administracao/ResumoDoUsuario'
import { useUsuarios } from '@/administracao/usuarios'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { Tela, Texto } from '@/ui'

// Usuários (RF-001 a RF-003), sobre as abas, aberta de "Mais". Sem busca nem filtro, como no site.
export default function Usuarios() {
  const { tema } = useMarca()
  const lista = useUsuarios()
  const aoRecusar = useAoRecusar()
  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.administracao.usuarios} testID="usuarios-voltar" semHistorico="/mais" />
      <ScrollView contentContainerStyle={estilos.conteudo}>
        {lista.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
        {lista.isError && <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />}
        {lista.data?.map((usuario) => (
          <Pressable
            key={usuario.id}
            testID={`usuario-${usuario.id}`}
            accessibilityRole="button"
            onPress={() => router.push(`/usuario/${usuario.id}`)}
            style={[estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
          >
            <Texto variante="forte">{usuario.nome}</Texto>
            <Texto variante="suave">{usuario.nome_de_usuario}</Texto>
            <ResumoDoUsuario usuario={usuario} />
          </Pressable>
        ))}
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { padding: 24, gap: 16 },
  cartao: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
})
