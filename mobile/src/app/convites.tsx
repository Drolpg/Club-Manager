import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Alert, ScrollView, Share, StyleSheet, View } from 'react-native'

import { useAoRecusar } from '@/administracao/acoesGerais'
import {
  CHAVE_DOS_CONVITES,
  useComandosDeConvite,
  useConvites,
  type Convite,
} from '@/administracao/convites'
import { dataEHora } from '@/administracao/datas'
import { chaveDoHistorico, Historico } from '@/administracao/Historico'
import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'
import { copiarSensivel } from '@/arquivos/areaDeTransferencia'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Selo, Tela, Texto } from '@/ui'

const TOM_DA_SITUACAO = { ATIVO: 'ok', USADO: 'neutro', EXPIRADO: 'aviso', REVOGADO: 'erro' } as const

interface LinkGerado {
  id: string
  link: string
}

// Convites (RF-012, RF-116), sobre as abas, aberta de "Mais". O link vive só no estado desta tela: some
// quando ela sai da pilha e nunca vai para cache, rota, log ou armazenamento.
export default function Convites() {
  const api = useApi()
  const cliente = useQueryClient()
  const lista = useConvites()
  const comandos = useComandosDeConvite()
  const aoRecusar = useAoRecusar()
  const conectado = useConectado()
  const [gerado, definirGerado] = useState<LinkGerado | null>(null)
  const [erro, definirErro] = useState<unknown>(null)
  const [ocupado, definirOcupado] = useState(false)
  // O estado só vale no próximo desenho: a referência impede dois pedidos do mesmo toque repetido.
  const enviando = useRef(false)

  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  async function enviar(comando: () => Promise<void>, id?: string) {
    if (enviando.current) return
    enviando.current = true
    definirOcupado(true)
    definirErro(null)
    let recusado = false
    try {
      await comando()
    } catch (falha) {
      definirErro(falha)
      aoRecusar(falha)
      recusado = falha instanceof ErroDaApi && falha.status === 403
    }
    if (!recusado) {
      void cliente.invalidateQueries({ queryKey: CHAVE_DOS_CONVITES })
      if (id) void cliente.invalidateQueries({ queryKey: chaveDoHistorico(id) })
    }
    enviando.current = false
    definirOcupado(false)
  }

  const gerar = () =>
    void enviar(async () => {
      const { id, link } = await comandos.gerar()
      definirGerado({ id, link })
    })

  function confirmar(titulo: string, texto: string, comando: () => Promise<void>, id: string) {
    Alert.alert(titulo, texto, [
      { text: TEXTOS.cancelar, style: 'cancel' },
      { text: titulo, style: 'destructive', onPress: () => void enviar(comando, id) },
    ])
  }

  const regenerar = ({ id }: Convite) =>
    confirmar(
      TEXTOS.administracao.regenerar,
      TEXTOS.administracao.confirmarRegenerar,
      async () => {
        const novo = await comandos.regenerar(id)
        definirGerado({ id: novo.id, link: novo.link })
      },
      id,
    )

  const revogar = ({ id }: Convite) =>
    confirmar(
      TEXTOS.administracao.revogar,
      TEXTOS.administracao.confirmarRevogar,
      async () => {
        await comandos.revogar(id)
        definirGerado((atual) => (atual?.id === id ? null : atual))
      },
      id,
    )

  const historico = (id: string) => () =>
    resultado(
      api.logada.GET('/api/v1/acesso/convites/{convite_id}/historico/', {
        params: { path: { convite_id: id } },
      }),
    )

  const bloqueado = !conectado || ocupado
  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.administracao.convites} testID="convites-voltar" semHistorico="/mais" />
      <ScrollView contentContainerStyle={estilos.conteudo}>
        <Botao
          rotulo={TEXTOS.administracao.gerarConvite}
          aoTocar={gerar}
          desabilitado={bloqueado}
          testID="convites-gerar"
        />
        {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
        {gerado && <LinkDoConvite key={gerado.link} link={gerado.link} />}
        {lista.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
        {lista.isError && <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />}
        {lista.data?.length === 0 && <Texto>{TEXTOS.administracao.nenhumConvite}</Texto>}
        {lista.data?.map((convite) => (
          <ItemDoConvite key={convite.id} convite={convite}>
            {convite.acoes.includes('regenerar') && (
              <Botao
                rotulo={TEXTOS.administracao.regenerar}
                variante="secundario"
                aoTocar={() => regenerar(convite)}
                desabilitado={bloqueado}
                testID={`convite-regenerar-${convite.id}`}
              />
            )}
            {convite.acoes.includes('revogar') && (
              <Botao
                rotulo={TEXTOS.administracao.revogar}
                variante="secundario"
                aoTocar={() => revogar(convite)}
                desabilitado={bloqueado}
                testID={`convite-revogar-${convite.id}`}
              />
            )}
            <Historico
              id={convite.id}
              consultar={historico(convite.id)}
              testID={`convite-historico-${convite.id}`}
            />
          </ItemDoConvite>
        ))}
      </ScrollView>
    </Tela>
  )
}

function ItemDoConvite({ convite, children }: { convite: Convite; children: ReactNode }) {
  const { tema } = useMarca()
  const textos = TEXTOS.administracao
  return (
    <View
      testID={`convite-${convite.id}`}
      style={[estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      <Selo
        texto={textos.situacoesDoConvite[convite.situacao] ?? convite.situacao}
        tom={TOM_DA_SITUACAO[convite.situacao as keyof typeof TOM_DA_SITUACAO] ?? 'neutro'}
      />
      <Texto>{textos.geradoPor(convite.gerado_por.nome)}</Texto>
      <Texto variante="suave">{textos.geradoEm(dataEHora(convite.gerado_em))}</Texto>
      <Texto variante="suave">{textos.expiraEm(dataEHora(convite.expira_em))}</Texto>
      {children}
    </View>
  )
}

// Copiar e compartilhar não falam com a API: valem também sem rede.
function LinkDoConvite({ link }: { link: string }) {
  const { tema } = useMarca()
  const [copiado, definirCopiado] = useState(false)
  const [falhou, definirFalhou] = useState(false)

  async function copiar() {
    try {
      await copiarSensivel(link)
      definirCopiado(true)
    } catch {
      definirFalhou(true)
    }
  }

  // Fechar a folha sem escolher não é erro: o sistema resolve a chamada normalmente.
  async function compartilhar() {
    try {
      await Share.share({ message: link })
    } catch {
      definirFalhou(true)
    }
  }

  return (
    <View style={[estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.marcaPrimaria }]}>
      <Texto>{TEXTOS.administracao.explicacaoDoLink}</Texto>
      <Texto variante="forte">{link}</Texto>
      <Botao rotulo={TEXTOS.administracao.copiarLink} aoTocar={() => void copiar()} testID="convite-copiar" />
      {copiado && <Texto accessibilityRole="alert">{TEXTOS.administracao.linkCopiado}</Texto>}
      <Botao
        rotulo={TEXTOS.administracao.compartilhar}
        variante="secundario"
        aoTocar={() => void compartilhar()}
        testID="convite-compartilhar"
      />
      {falhou && <Texto variante="erro">{TEXTOS.algoDeuErrado}</Texto>}
    </View>
  )
}

const estilos = StyleSheet.create({
  conteudo: { padding: 24, gap: 16 },
  cartao: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
})
