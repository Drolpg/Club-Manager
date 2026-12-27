import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { router, Stack, useSegments, type Href } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { ROTA_DO_LINK } from '@/acesso/link'
import { useLinkRecebido } from '@/acesso/linkRecebido'
import { levarAEntrada } from '@/acesso/navegacao'
import { ProvedorDaApi } from '@/api/ProvedorDaApi'
import { lerAmbiente } from '@/config/ambiente'
import { validarConfiguracao } from '@/config/configuracao'
import { comecarAEsperar, pararDeEsperar, tomarLinkEmEspera } from '@/links/abertura'
import { ProvedorDeMarca, useMarca } from '@/marca/ProvedorDeMarca'
import { ProvedorDeNotificacoes, useNotificacoes } from '@/notificacoes/ProvedorDeNotificacoes'
import { ligarConexaoAoCache } from '@/rede/conexao'
import type { EstadoDaSessao } from '@/sessao/estado'
import { ProvedorDeSessao, useSessao } from '@/sessao/ProvedorDeSessao'
import { TEXTOS } from '@/textos'
import { Botao, MedidaDaLetra, Tela, Texto } from '@/ui'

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
      <MedidaDaLetra />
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
  useAbrirOQueEspera(estado)
  useAbrirLinkDoSite(estado === 'FORA')
  if (estado === 'SEM_CONEXAO') return <SemConexao />
  if (estado !== 'DENTRO' && estado !== 'FORA') return <Abertura />
  const dentro = estado === 'DENTRO'
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Fora da sessão, uma rota logada leva à entrada, e não à primeira tela do fluxo de acesso. */}
      <Stack.Protected guard={dentro} redirectTo="/entrar">
        <Stack.Screen name="(logado)" />
      </Stack.Protected>
      <Stack.Protected guard={!dentro}>
        <Stack.Screen name="entrar" />
        <Stack.Screen name="(acesso)" />
      </Stack.Protected>
    </Stack>
  )
}

// Um toque no push só é aberto com a sessão confirmada, e o fluxo é o mesmo da caixa (RF-160). No Android,
// a tarefa recriada depois de o sistema encerrar o app volta com o link que a abriu; o toque que chega junto é
// mais novo. O link tocado durante a abertura também espera, e é mais novo que o toque que ainda está aqui:
// um toque posterior já o teria descartado.
function useAbrirOQueEspera(estado: EstadoDaSessao) {
  const { toqueEmEspera, atenderToque } = useNotificacoes()
  const dentro = estado === 'DENTRO'
  const conferida = dentro || estado === 'FORA'
  useEffect(() => {
    comecarAEsperar()
    return pararDeEsperar
  }, [])
  useEffect(() => {
    if (!conferida) return
    const link = tomarLinkEmEspera()
    // Fora da sessão, como o link que abre o app: a pessoa vai à entrada, e o item não é pedido.
    if (!dentro) return
    if (toqueEmEspera) atenderToque()
    if (link) {
      router.navigate(link as Href)
      return
    }
    if (!toqueEmEspera) return
    // Com o app aberto pelo toque, a aba de avisos ainda não existe: ela nasce com a caixa embaixo.
    router.push(
      { pathname: '/notificacoes/[id]', params: { id: toqueEmEspera, origem: 'push' } },
      { withAnchor: true },
    )
  }, [conferida, dentro, toqueEmEspera, atenderToque])
}

// O convite, a verificação ou a nova senha tocados fora do app. O grupo do fluxo é montado de novo, para não
// ficar com o link anterior. Com alguém na sessão, quem responde é o aviso da área logada.
function useAbrirLinkDoSite(fora: boolean) {
  const link = useLinkRecebido()
  // Ao sair da área logada, o roteador ainda vai trocar a pilha pela entrada: o que se abrisse antes sumiria.
  const grupo: string | undefined = useSegments()[0]
  const pronta = fora && (grupo === 'entrar' || grupo === '(acesso)')
  useEffect(() => {
    if (!pronta || !link) return
    levarAEntrada()
    router.push(ROTA_DO_LINK[link.tipo])
  }, [pronta, link])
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
    <Tela semBarra>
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
