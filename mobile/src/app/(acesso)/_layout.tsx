import { Stack } from 'expo-router'

import { ProvedorDoFluxo } from '@/acesso/fluxo'

// As telas de convite, cadastro, verificação, recuperação e redefinição, só fora da sessão. O estado do
// fluxo (o token do link) vive aqui: quando o grupo sai da pilha, ao voltar à entrada ou ao abrir a sessão,
// ele é desmontado e o token some da memória (RNF-17).
export default function GrupoDoAcesso() {
  return (
    <ProvedorDoFluxo>
      <Stack screenOptions={{ headerShown: false }} />
    </ProvedorDoFluxo>
  )
}
