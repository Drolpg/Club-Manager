// As peças das telas de gestão: a recusa à vista, o cadastro no alto e os itens num cartão de linhas, com os
// botões que a API traz em cada um.
import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { mensagemDoErro, TEXTOS } from '@/textos'
import {
  Botao,
  Cartao,
  FalhaDaLista,
  GrupoDeBotoes,
  LinhaDeItem,
  ListaCarregando,
  ListaVazia,
  Secao,
  Selo,
  Tela,
  Texto,
  type Icone,
} from '@/ui'

export function TelaDeGestao({
  titulo,
  testIDDeVoltar,
  erro,
  children,
}: {
  titulo: string
  testIDDeVoltar: string
  /** O texto da recusa da última ação. */
  erro?: string | null
  children: ReactNode
}) {
  return (
    <Tela>
      <TopoComVoltar titulo={titulo} testID={testIDDeVoltar} semHistorico="/mais" />
      {/* Fora da rolagem: a recusa de uma ação no fim da lista continua à vista. */}
      {erro && (
        <Texto variante="erro" style={estilos.erro} accessibilityRole="alert">
          {erro}
        </Texto>
      )}
      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </Tela>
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
  selos?: readonly { texto: string; tom: 'ok' | 'neutro' }[]
  /** Os campos da edição aberta neste item. */
  edicao?: ReactNode
  acoes?: readonly AcaoDaLinha[]
  testID: string
}

export function LinhaDaGestao(props: PropsDaLinha) {
  const { icone, titulo, detalhes, selos = [], edicao, acoes = [], testID } = props
  const visiveis = acoes.filter((acao) => acao.visivel)
  return (
    <LinhaDeItem
      testID={testID}
      icone={icone}
      titulo={titulo}
      detalhe={detalhes}
      aoLado={
        selos.length > 0 && selos.map(({ texto, tom }) => <Selo key={texto} texto={texto} tom={tom} />)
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
  erro: { paddingHorizontal: 16, paddingBottom: 10 },
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
  embaixo: { paddingTop: 10, gap: 10 },
})
