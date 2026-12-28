import { router, type Href } from 'expo-router'
import type { ReactNode } from 'react'
import { Alert, ScrollView, StyleSheet, View } from 'react-native'

import { PrivacidadeNoSite } from '@/acesso/PrivacidadeNoSite'
import { TelefoneDaConta } from '@/acesso/TelefoneDaConta'
import {
  GERENCIAR_CONVITES,
  GERENCIAR_USUARIOS,
  useAcoesGeraisDoAcesso,
} from '@/administracao/acoesGerais'
import { useGerenciaMotivos } from '@/aprovacoes/acoesGerais'
import { useVeFeed } from '@/comunicados/acoesGerais'
import { useGerenciaCategoriasDeDocumento, useVeDocumentos } from '@/documentos/acoesGerais'
import { useGerenciaCategoriasDeEvento, useVeEventos } from '@/eventos/acoesGerais'
import {
  useGerenciaCategoriasFinanceiras,
  useGerenciaChavesPix,
  usePedeGasto,
} from '@/financeiro/acoesGerais'
import { useGerenciaMarca } from '@/marca/acoesGerais'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { SecaoDeNotificacoes } from '@/notificacoes/SecaoDeNotificacoes'
import {
  GERENCIAR_CARGOS,
  GERENCIAR_PERMISSOES,
  GERENCIAR_SETORES,
  useAcoesGeraisDePermissoes,
} from '@/permissoes/acoesGerais'
import type { NomeDoTema } from '@/sessao/armazenamento'
import { useSessao } from '@/sessao/ProvedorDeSessao'
import { TEXTOS } from '@/textos'
import { Botao, ItemDeEscolha, Linha, LinhaDeItem, Secao, Tela, Texto, type Icone } from '@/ui'
import { VersaoInstalada } from '@/versao/VersaoInstalada'

const TEMAS: readonly NomeDoTema[] = ['claro', 'escuro', 'neutro']

interface Atalho {
  chave: string
  rotulo: string
  icone: Icone
  destino: Href
  visivel: boolean
}

interface PropsDoGrupo {
  titulo: string
  itens: readonly Atalho[]
  testID?: string
  testIDDoCartao?: string
  /** O que vem antes dos atalhos, no mesmo cartão. */
  children?: ReactNode
}

// Um grupo de atalhos num cartão só; sem nada a mostrar, o grupo não existe.
function Grupo({ titulo, itens, testID, testIDDoCartao, children }: PropsDoGrupo) {
  const visiveis = itens.filter((item) => item.visivel)
  if (visiveis.length === 0) return null
  return (
    <View testID={testID}>
      <Secao titulo={titulo} tipo="linhas" testID={testIDDoCartao}>
        {children}
        {visiveis.map(({ chave, rotulo, icone, destino }) => (
          <LinhaDeItem
            key={chave}
            icone={icone}
            titulo={rotulo}
            aoTocar={() => router.push(destino)}
            testID={`mais-${chave}`}
          />
        ))}
      </Secao>
    </View>
  )
}

export default function Mais() {
  const { nomeDoTema, temaPadrao, estilo, estilosDoClube, escolherTema } = useMarca()
  const { usuario, sair } = useSessao()
  const acoes = useAcoesGeraisDoAcesso().data?.acoes ?? []
  const gerenciaUsuarios = acoes.includes(GERENCIAR_USUARIOS)
  const gerenciaConvites = acoes.includes(GERENCIAR_CONVITES)
  const acoesDePermissoes = useAcoesGeraisDePermissoes().data?.acoes ?? []
  const gerenciaCargos = acoesDePermissoes.includes(GERENCIAR_CARGOS)
  const gerenciaSetores = acoesDePermissoes.includes(GERENCIAR_SETORES)
  const gerenciaPermissoes = acoesDePermissoes.includes(GERENCIAR_PERMISSOES)
  const gerenciaMotivos = useGerenciaMotivos()
  const gerenciaCategoriasFinanceiras = useGerenciaCategoriasFinanceiras()
  const gerenciaCategoriasDeEvento = useGerenciaCategoriasDeEvento()
  const gerenciaCategoriasDeDocumento = useGerenciaCategoriasDeDocumento()
  const gerenciaChavesPix = useGerenciaChavesPix()
  const gerenciaMarca = useGerenciaMarca()
  const pedeGasto = usePedeGasto()
  const veEventos = useVeEventos()
  const veDocumentos = useVeDocumentos()
  const veFeed = useVeFeed()
  const conta: Atalho[] = [
    {
      chave: 'perfil',
      rotulo: TEXTOS.perfil.titulo,
      icone: 'person-outline',
      destino: '/perfil',
      visivel: true,
    },
    {
      chave: 'relatorios',
      rotulo: TEXTOS.relatorios.titulo,
      icone: 'bar-chart-outline',
      destino: '/relatorios',
      visivel: true,
    },
    {
      chave: 'aparelhos',
      rotulo: TEXTOS.aparelhos.meus,
      icone: 'phone-portrait-outline',
      destino: '/aparelhos',
      visivel: true,
    },
  ]
  const clube: Atalho[] = [
    {
      chave: 'pedir-gasto',
      rotulo: TEXTOS.pedirGasto,
      icone: 'receipt-outline',
      destino: '/gasto/novo',
      visivel: pedeGasto,
    },
    {
      chave: 'eventos',
      rotulo: TEXTOS.inicioEventos,
      icone: 'calendar-outline',
      destino: '/eventos',
      visivel: veEventos,
    },
    {
      chave: 'documentos',
      rotulo: TEXTOS.inicioDocumentos,
      icone: 'document-outline',
      destino: '/documentos',
      visivel: veDocumentos,
    },
    {
      chave: 'feed',
      rotulo: TEXTOS.inicioFeed,
      icone: 'megaphone-outline',
      destino: '/feed',
      visivel: veFeed,
    },
  ]
  const administracao: Atalho[] = [
    {
      chave: 'usuarios',
      rotulo: TEXTOS.administracao.usuarios,
      icone: 'people-outline',
      destino: '/usuarios',
      visivel: gerenciaUsuarios,
    },
    {
      chave: 'convites',
      rotulo: TEXTOS.administracao.convites,
      icone: 'mail-outline',
      destino: '/convites',
      visivel: gerenciaConvites,
    },
    {
      chave: 'cargos',
      rotulo: TEXTOS.permissoes.itens.cargos.titulo,
      icone: 'briefcase-outline',
      destino: '/cargos',
      visivel: gerenciaCargos,
    },
    {
      chave: 'setores',
      rotulo: TEXTOS.permissoes.itens.setores.titulo,
      icone: 'grid-outline',
      destino: '/setores',
      visivel: gerenciaSetores,
    },
    {
      chave: 'permissoes',
      rotulo: TEXTOS.permissoes.titulo,
      icone: 'key-outline',
      destino: '/permissoes',
      visivel: gerenciaPermissoes,
    },
    {
      chave: 'motivos',
      rotulo: TEXTOS.catalogos.motivos.titulo,
      icone: 'chatbox-outline',
      destino: '/motivos',
      visivel: gerenciaMotivos,
    },
    {
      chave: 'categorias-financeiras',
      rotulo: TEXTOS.catalogos.financeiras.titulo,
      icone: 'pricetag-outline',
      destino: '/categorias-financeiras',
      visivel: gerenciaCategoriasFinanceiras,
    },
    {
      chave: 'categorias-de-evento',
      rotulo: TEXTOS.catalogos.simples.tipos.eventos.titulo,
      icone: 'pricetag-outline',
      destino: '/categorias-de-evento',
      visivel: gerenciaCategoriasDeEvento,
    },
    {
      chave: 'categorias-de-documento',
      rotulo: TEXTOS.catalogos.simples.tipos.documentos.titulo,
      icone: 'pricetag-outline',
      destino: '/categorias-de-documento',
      visivel: gerenciaCategoriasDeDocumento,
    },
    {
      chave: 'chaves-pix',
      rotulo: TEXTOS.catalogos.pix.titulo,
      icone: 'qr-code-outline',
      destino: '/chaves-pix',
      visivel: gerenciaChavesPix,
    },
    {
      chave: 'marca',
      rotulo: TEXTOS.marca.botao,
      icone: 'color-palette-outline',
      destino: '/marca',
      visivel: gerenciaMarca,
    },
  ]

  function confirmarSaida() {
    Alert.alert(TEXTOS.confirmarSaidaTitulo, TEXTOS.confirmarSaidaTexto, [
      { text: TEXTOS.cancelar, style: 'cancel' },
      { text: TEXTOS.confirmarSair, style: 'destructive', onPress: () => void sair() },
    ])
  }

  return (
    <Tela>
      <ScrollView contentContainerStyle={estilos.conteudo}>
        <Texto variante="titulo" accessibilityRole="header">
          {TEXTOS.abaMais}
        </Texto>
        {usuario && (
          <Grupo titulo={TEXTOS.secaoConta} itens={conta}>
            <View style={estilos.dados}>
              <Linha rotulo={TEXTOS.rotuloNome} valor={usuario.nome} />
              <Linha rotulo={TEXTOS.rotuloNomeDeUsuario} valor={usuario.nome_de_usuario} />
              <Linha rotulo={TEXTOS.rotuloEmail} valor={usuario.email} />
              <TelefoneDaConta />
            </View>
          </Grupo>
        )}
        <Grupo titulo={TEXTOS.secaoClube} itens={clube} testID="mais-clube" />
        <Grupo
          titulo={TEXTOS.administracao.titulo}
          itens={administracao}
          testIDDoCartao="mais-grupo-administracao"
        />
        <Secao titulo={TEXTOS.secaoTema}>
          {TEMAS.map((nome) => (
            <ItemDeEscolha
              key={nome}
              rotulo={TEXTOS.temas[nome]}
              observacao={nome === temaPadrao ? TEXTOS.padraoDoClube : undefined}
              escolhido={!estilo && nome === nomeDoTema}
              aoEscolher={() => void escolherTema(nome)}
              testID={`mais-tema-${nome}`}
            />
          ))}
          {estilosDoClube.length > 0 && (
            <Texto variante="forte" accessibilityRole="header">
              {TEXTOS.estilos.titulo}
            </Texto>
          )}
          {estilosDoClube.map(({ id, nome, base, cor }) => (
            <ItemDeEscolha
              key={id}
              rotulo={nome}
              observacao={TEXTOS.estilos.opcao(base)}
              amostra={cor}
              escolhido={estilo?.id === id}
              aoEscolher={() => void escolherTema({ id, base })}
              testID={`mais-estilo-${id}`}
            />
          ))}
        </Secao>
        <SecaoDeNotificacoes />
        <Secao titulo={TEXTOS.secaoSobre}>
          <VersaoInstalada />
          <PrivacidadeNoSite />
        </Secao>
        <Botao rotulo={TEXTOS.botaoSair} variante="secundario" aoTocar={confirmarSaida} testID="mais-sair" />
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 14 },
  dados: { paddingVertical: 12, gap: 12 },
})
