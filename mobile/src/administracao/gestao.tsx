// As peças das telas de gestão: a recusa à vista, o cadastro no alto e os itens num cartão de linhas, com os
// botões que a API traz em cada um.
import type { ComponentRef, ReactNode, Ref } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { mensagemDoErro, TEXTOS } from '@/textos'
import {
  Botao,
  Cartao,
  Confirmacao,
  FalhaDaLista,
  GrupoDeBotoes,
  LinhaDeItem,
  LinhaDoCartao,
  ListaCarregando,
  ListaEmCartao,
  ListaVazia,
  Secao,
  Selo,
  Tela,
  Texto,
  type Icone,
} from '@/ui'

interface PropsDaTela {
  titulo: string
  testIDDeVoltar: string
  /** O texto da recusa da última ação. */
  erro?: string | null
  /** O cadastro que a API acabou de aceitar. */
  aviso?: string | null
  children?: ReactNode
}

function Moldura({ titulo, testIDDeVoltar, erro, aviso, children }: PropsDaTela) {
  return (
    <Tela>
      <TopoComVoltar titulo={titulo} testID={testIDDeVoltar} semHistorico="/mais" />
      {/* Fora da rolagem: o resultado de uma ação no fim da lista continua à vista. */}
      {erro && (
        <Texto variante="erro" style={estilos.mensagem} accessibilityRole="alert">
          {erro}
        </Texto>
      )}
      {aviso && <Confirmacao texto={aviso} style={estilos.mensagem} />}
      {children}
    </Tela>
  )
}

export function TelaDeGestao({
  children,
  rolagem,
  ...moldura
}: PropsDaTela & {
  /** Para quem leva a pessoa a outro ponto da tela. */
  rolagem?: Ref<ComponentRef<typeof ScrollView>>
}) {
  return (
    <Moldura {...moldura}>
      <ScrollView
        ref={rolagem}
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </Moldura>
  )
}

interface PropsDaLista<Item> extends PropsDaTela {
  consulta: Consulta<Item> & { isRefetching: boolean }
  chave: (item: Item) => string
  desenhar: (item: Item) => React.JSX.Element
  vazio?: string
  orientacao?: string
  filtrada?: boolean
  busca?: string
  separados?: boolean
  comCampos?: boolean
  testID?: string
}

/**
 * A tela de gestão que pode ter centenas de itens: só as linhas perto da tela são montadas. O que uma linha
 * guarda aberto fica na tela, e não nela, porque a linha some e volta com a rolagem.
 */
export function ListaDaGestao<Item>(props: PropsDaLista<Item>) {
  const { titulo, testIDDeVoltar, erro, aviso, children, consulta, desenhar, ...lista } = props
  return (
    <Moldura titulo={titulo} testIDDeVoltar={testIDDeVoltar} erro={erro} aviso={aviso}>
      <ListaEmCartao
        testID="itens-da-gestao"
        {...lista}
        consulta={consulta}
        itens={consulta.data}
        desenhar={(item, posicao) =>
          lista.separados ? desenhar(item) : <FaixaDaGestao {...posicao}>{desenhar(item)}</FaixaDaGestao>
        }
      >
        {children}
      </ListaEmCartao>
    </Moldura>
  )
}

/** A faixa de um item no cartão da lista, com a divisória que a separa da anterior. */
export function FaixaDaGestao({
  primeira,
  ultima,
  children,
}: {
  primeira: boolean
  ultima: boolean
  children: ReactNode
}) {
  const { tema } = useMarca()
  return (
    <LinhaDoCartao primeira={primeira} ultima={ultima} testID="faixa-da-gestao">
      <View style={!primeira && [estilos.divisoria, { borderTopColor: tema.cartaoBorda }]}>{children}</View>
    </LinhaDoCartao>
  )
}

interface Consulta<Item> {
  data: Item[] | undefined
  isError: boolean
  error: unknown
  refetch: () => unknown
}

/** O carregamento, ou a falha, que aparece também acima do que já veio: aquilo pode estar velho. */
export function EsperaDaConsulta({ consulta }: { consulta: Consulta<unknown> }) {
  if (consulta.isError) {
    return (
      <FalhaDaLista
        mensagem={mensagemDoErro(consulta.error)}
        aoTentar={() => void consulta.refetch()}
      />
    )
  }
  return consulta.data ? null : <ListaCarregando />
}

export function ItensDaGestao<Item>({
  consulta,
  vazio,
  desenhar,
  testID = 'itens-da-gestao',
}: {
  consulta: Consulta<Item>
  vazio?: string
  desenhar: (item: Item) => ReactNode
  testID?: string
}) {
  const itens = consulta.data ?? []
  return (
    <>
      <EsperaDaConsulta consulta={consulta} />
      {consulta.data?.length === 0 && vazio !== undefined && <ListaVazia texto={vazio} />}
      {itens.length > 0 && (
        <Cartao tipo="linhas" testID={testID}>
          {itens.map(desenhar)}
        </Cartao>
      )}
    </>
  )
}

/** Os itens de um grupo com título; sem nenhum, o texto que diz isso. */
export function GrupoDaGestao<Item>({
  titulo,
  itens,
  vazio,
  desenhar,
}: {
  titulo: string
  itens: readonly Item[]
  vazio: string
  desenhar: (item: Item) => ReactNode
}) {
  return (
    <Secao titulo={titulo} tipo={itens.length > 0 ? 'linhas' : 'normal'} testID="itens-da-gestao">
      {itens.length > 0 ? itens.map(desenhar) : <Texto>{vazio}</Texto>}
    </Secao>
  )
}

export interface AcaoDaLinha {
  rotulo: string
  /** Se a API traz a ação neste item. */
  visivel: boolean
  aoTocar: () => void
  perigo?: boolean
  desabilitado?: boolean
  testID?: string
}

interface PropsDaLinha {
  icone: Icone
  titulo: string
  detalhes?: readonly string[]
  /** Entre o título e os selos. */
  aoLado?: ReactNode
  selos?: readonly { texto: string; tom: 'ok' | 'neutro' }[]
  /** Os campos da edição aberta neste item. */
  edicao?: ReactNode
  acoes?: readonly AcaoDaLinha[]
  /** O que diz de qual item são os botões; sem ele, o título. */
  item?: string
  testID: string
}

export function LinhaDaGestao(props: PropsDaLinha) {
  const { icone, titulo, detalhes, selos = [], edicao, acoes = [], item = titulo, testID } = props
  const { aoLado } = props
  const visiveis = acoes.filter((acao) => acao.visivel)
  return (
    <LinhaDeItem
      testID={testID}
      icone={icone}
      titulo={titulo}
      detalhe={detalhes}
      aoLado={
        (Boolean(aoLado) || selos.length > 0) && (
          <>
            {aoLado}
            {selos.map(({ texto, tom }) => (
              <Selo key={texto} texto={texto} tom={tom} />
            ))}
          </>
        )
      }
    >
      {(Boolean(edicao) || visiveis.length > 0) && (
        <View style={estilos.embaixo}>
          {edicao}
          <GrupoDeBotoes>
            {visiveis.map(({ rotulo, aoTocar, perigo = false, desabilitado, testID: id }) => (
              <Botao
                key={rotulo}
                rotulo={rotulo}
                doItem={item}
                variante={perigo ? 'perigo' : 'secundario'}
                aoTocar={aoTocar}
                desabilitado={desabilitado}
                testID={id}
              />
            ))}
          </GrupoDeBotoes>
        </View>
      )}
    </LinhaDeItem>
  )
}

/** Os campos de uma edição na própria linha, com o botão que salva e "Cancelar". */
export function EdicaoDaLinha({
  rotulo,
  aoSalvar,
  aoCancelar,
  desabilitado,
  children,
}: {
  rotulo: string
  aoSalvar: () => void
  aoCancelar: () => void
  desabilitado: boolean
  children: ReactNode
}) {
  return (
    <>
      {children}
      <GrupoDeBotoes>
        <Botao rotulo={rotulo} aoTocar={aoSalvar} desabilitado={desabilitado} />
        <Botao rotulo={TEXTOS.cancelar} variante="secundario" aoTocar={aoCancelar} />
      </GrupoDeBotoes>
    </>
  )
}

const estilos = StyleSheet.create({
  mensagem: { paddingHorizontal: 16, paddingBottom: 10 },
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
  divisoria: { borderTopWidth: 1 },
  embaixo: { paddingTop: 10, gap: 10 },
})
