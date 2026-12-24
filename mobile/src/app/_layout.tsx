import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { router, Stack } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { ProvedorDaApi } from '@/api/ProvedorDaApi'
import { lerAmbiente } from '@/config/ambiente'
import { validarConfiguracao } from '@/config/configuracao'
import { ProvedorDeMarca, useMarca } from '@/marca/ProvedorDeMarca'
import { ProvedorDeNotificacoes, useNotificacoes } from '@/notificacoes/ProvedorDeNotificacoes'
import { ligarConexaoAoCache } from '@/rede/conexao'
import { ProvedorDeSessao, useSessao } from '@/sessao/ProvedorDeSessao'
import { TEXTOS } from '@/textos'
import { Botao, Tela, Texto } from '@/ui'

export default function Raiz() {
  // A configuração é conferida antes de qualquer provedor que fale com a API (RNF-22).
  const configuracao = validarConfiguracao(lerAmbiente())
  if (!configuracao.valida) return <ConfiguracaoInvalida />
  return <App endereco={configuracao.endereco} />
}

function App({ endereco }: { endereco: string }) {
  // Cache só em memória (ADR-025): nada de persistência no aparelho. A escrita não espera a rede: sem ela,
  // falha na hora, em vez de ficar pausada e sair sozinha depois (sem fila de ações offline).
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { mutations: { networkMode: 'always' } } }),
  )
  useEffect(() => ligarConexaoAoCache(), [])
  return (
    <ProvedorDaApi endereco={endereco}>
      <QueryClientProvider client={cliente}>
        {/* A marca fica acima da sessão: é pública e continua depois da saída. */}
        <ProvedorDeMarca>
          <ProvedorDeSessao>
            <ProvedorDeNotificacoes>
              <Navegacao />
            </ProvedorDeNotificacoes>
          </ProvedorDeSessao>
        </ProvedorDeMarca>
      </QueryClientProvider>
    </ProvedorDaApi>
  )
}

// A área logada só existe com a sessão confirmada; fora dela, só a entrada e as telas do fluxo de acesso
// (convite, cadastro, verificação, recuperação e redefinição), que com a sessão confirmada não são
// alcançáveis (RN-028). Nada aqui depende de cargo ou de papel de admin (RNF-12): as abas que variam
// seguem só o que a API informa (ADR-026).
function Navegacao() {
  const { estado } = useSessao()
  useAbrirToque(estado === 'DENTRO')
  if (estado === 'SEM_CONEXAO') return <SemConexao />
  if (estado !== 'DENTRO' && estado !== 'FORA') return <Abertura />
  const dentro = estado === 'DENTRO'
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Fora da sessão, uma rota logada leva à entrada, e não à primeira tela do fluxo de acesso. */}
      <Stack.Protected guard={dentro} redirectTo="/entrar">
        <Stack.Screen name="(logado)" />
        {/* "Meu perfil" sobre as abas, aberto de "Mais" (RF-167). */}
        <Stack.Screen name="perfil" />
        {/* "Meus aparelhos" sobre as abas, aberto de "Mais" (RF-151). */}
        <Stack.Screen name="aparelhos" />
        {/* "Relatórios" sobre as abas, aberto de "Mais" ou do aviso de um pedido (RF-168). */}
        <Stack.Screen name="relatorios" />
        {/* "Usuários" e "Convites" sobre as abas, abertas de "Mais" (RF-169). */}
        <Stack.Screen name="usuarios" />
        <Stack.Screen name="usuario/[id]" />
        <Stack.Screen name="usuario/[id]/perfil" />
        <Stack.Screen name="convites" />
        {/* "Cargos", "Setores" e "Permissões" sobre as abas, abertas de "Mais" (RF-169). */}
        <Stack.Screen name="cargos" />
        <Stack.Screen name="setores" />
        <Stack.Screen name="permissoes" />
        {/* Os catálogos do clube sobre as abas, abertos de "Mais" (RF-169). */}
        <Stack.Screen name="motivos" />
        <Stack.Screen name="categorias-financeiras" />
        <Stack.Screen name="categorias-de-evento" />
        <Stack.Screen name="categorias-de-documento" />
        <Stack.Screen name="chaves-pix" />
        {/* "Personalização da marca" sobre as abas, aberta de "Mais" (RF-169). */}
        <Stack.Screen name="marca" />
        {/* O detalhe de uma solicitação fica sobre as abas: aberto da lista, da caixa ou do push. */}
        <Stack.Screen name="solicitacao/[id]" />
        {/* Detalhe e formulários de cobrança ficam sobre as abas, no mesmo padrão de solicitação. */}
        <Stack.Screen name="cobranca/[id]" />
        <Stack.Screen name="cobranca/nova" />
        <Stack.Screen name="cobranca/lote" />
        {/* Detalhe de entrada sobre as abas: aberto da lista, da caixa ou do push. */}
        <Stack.Screen name="entrada/[id]" />
        <Stack.Screen name="entrada/nova" />
        {/* Detalhe de saída sobre as abas: aberto da lista, de um lançamento, da caixa ou do push. */}
        <Stack.Screen name="saida/[id]" />
        {/* Estornos registrados sobre as abas: abertos da área de saídas. */}
        <Stack.Screen name="estornos" />
        {/* Pedir gasto sobre as abas: aberto da área de saídas; a solicitação criada toma o lugar dele. */}
        <Stack.Screen name="gasto/novo" />
        {/* Eventos (RF-166): a área, o detalhe e os formulários sobre as abas. */}
        <Stack.Screen name="eventos" />
        <Stack.Screen name="evento/[id]" />
        <Stack.Screen name="evento/novo" />
        <Stack.Screen name="evento/[id]/editar" />
        {/* Documentos e atas (RF-167): a área, o detalhe e os formulários sobre as abas. */}
        <Stack.Screen name="documentos" />
        <Stack.Screen name="documento/[id]" />
        <Stack.Screen name="documento/novo" />
        <Stack.Screen name="documento/ata" />
        {/* Feed e comunicados (RF-167): a área do feed sobre as abas. */}
        <Stack.Screen name="feed" />
        <Stack.Screen name="comunicado/[id]" />
        <Stack.Screen name="comunicado/novo" />
        <Stack.Screen name="comunicado/[id]/editar" />
        <Stack.Screen name="despublicados" />
        {/* Recorrências não têm detalhe na API: criar, editar e histórico ficam sobre as abas. */}
        <Stack.Screen name="recorrencia/nova" />
        <Stack.Screen name="recorrencia/[id]/editar" />
        <Stack.Screen name="recorrencia/[id]/historico" />
        <Stack.Screen name="suspensao/nova" />
        <Stack.Screen name="suspensao/[id]/historico" />
      </Stack.Protected>
      <Stack.Protected guard={!dentro}>
        <Stack.Screen name="entrar" />
        <Stack.Screen name="(acesso)" />
      </Stack.Protected>
    </Stack>
  )
}

// Um toque no push só é aberto com a sessão confirmada, e o fluxo é o mesmo da caixa (RF-160). Fica na raiz,
// e não nas abas, porque o app aberto por um link começa no detalhe do item, sem elas. No Android, a tarefa
// recriada depois de o sistema encerrar o app volta com esse link; o toque que chega junto é mais novo.
function useAbrirToque(dentro: boolean) {
  const { toqueEmEspera, atenderToque } = useNotificacoes()
  useEffect(() => {
    if (!dentro || !toqueEmEspera) return
    atenderToque()
    router.push({ pathname: '/notificacoes/[id]', params: { id: toqueEmEspera, origem: 'push' } })
  }, [dentro, toqueEmEspera, atenderToque])
}

// Enquanto a sessão é conferida, só o fundo do tema, como a tela de abertura.
function Abertura() {
  const { tema } = useMarca()
  return <View testID="abertura" style={[estilos.abertura, { backgroundColor: tema.fundo }]} />
}

// Abriu sem rede com a sessão guardada: nada foi carregado ainda e o token continua guardado.
function SemConexao() {
  const { tentarDeNovo } = useSessao()
  return (
    <Tela>
      <View style={estilos.centro}>
        <Texto variante="titulo" accessibilityRole="header">
          {TEXTOS.semConexaoTitulo}
        </Texto>
        <Texto style={estilos.textoCentrado}>{TEXTOS.semConexaoTexto}</Texto>
        <Botao rotulo={TEXTOS.tentarDeNovo} aoTocar={() => void tentarDeNovo()} testID="sem-conexao-tentar" />
      </View>
    </Tela>
  )
}

function ConfiguracaoInvalida() {
  return (
    <View style={estilos.centro} accessibilityRole="alert">
      <Text style={estilos.titulo}>{TEXTOS.configuracaoInvalidaTitulo}</Text>
      <Text>{TEXTOS.configuracaoInvalidaTexto}</Text>
    </View>
  )
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  titulo: { fontSize: 20, fontWeight: '700' },
  abertura: { flex: 1 },
  textoCentrado: { textAlign: 'center' },
})
