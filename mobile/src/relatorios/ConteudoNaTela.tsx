import { StyleSheet, View } from 'react-native'

import { PaginasSeguintes } from '@/perfil/PaginasSeguintes'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Cartao, GrupoDeBotoes, Linha, ListaEmCartao, ListaVazia, Secao, Texto } from '@/ui'

import { usePedir, useTipos } from './consultas'
import {
  usePartes,
  type ConsultaDeRelatorio,
  type Linha as LinhaDaTabela,
  type RelatorioNaTela,
  type TabelaNaTela,
  type useRelatorioNaTela,
} from './naTela'
import { comoTexto, inteiro, linhaComoCartao } from './valores'

const textos = TEXTOS.relatorios

// As tabelas viram uma lista só, para o Android desenhar apenas o que está à vista.
type Item =
  | { tipo: 'titulo'; chave: string; texto: string; vazia: boolean }
  | { tipo: 'linha'; chave: string; colunas: TabelaNaTela['colunas']; linha: LinhaDaTabela }
  | { tipo: 'fim'; chave: string; indice: number }

interface Props {
  consulta: ConsultaDeRelatorio
  relatorio: RelatorioNaTela
  resposta: ReturnType<typeof useRelatorioNaTela>
}

/** O resumo, o pedido do arquivo igual e as tabelas, cada linha num cartão. */
export function ConteudoNaTela({ consulta, relatorio, resposta }: Props) {
  const { partes, carregando, falha, carregarMais } = usePartes(consulta, relatorio)
  const vazio = relatorio.tabelas.every((tabela) => tabela.total_de_linhas === 0)

  const itens = vazio
    ? []
    : relatorio.tabelas.flatMap((tabela, indice): Item[] => {
        const linhas = partes[indice]?.linhas ?? []
        const chave = (resto: string | number) => `${tabela.posicao}-${resto}`
        const vazia = tabela.total_de_linhas === 0
        return [
          { tipo: 'titulo', chave: chave('titulo'), texto: tabela.titulo, vazia },
          // A linha não traz ID, e a lista só cresce no fim: a posição serve de chave.
          ...linhas.map((linha, numero): Item => ({
            tipo: 'linha',
            chave: chave(numero),
            colunas: tabela.colunas,
            linha,
          })),
          ...(tabela.total_de_linhas > linhas.length
            ? [{ tipo: 'fim' as const, chave: chave('fim'), indice }]
            : []),
        ]
      })

  function desenhar(item: Item) {
    if (item.tipo === 'titulo') {
      return (
        <View style={estilos.titulo}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {item.texto}
          </Texto>
          {item.vazia && <Texto variante="suave">{textos.semRegistros}</Texto>}
        </View>
      )
    }
    if (item.tipo === 'linha') return <CartaoDaLinha colunas={item.colunas} linha={item.linha} />
    const parte = partes[item.indice]
    const total = relatorio.tabelas[item.indice]?.total_de_linhas ?? 0
    return (
      <View>
        <Texto variante="suave">
          {textos.linhasMostradas(inteiro(parte?.linhas.length ?? 0), inteiro(total))}
        </Texto>
        {parte?.mudou ? (
          <Texto variante="erro">{textos.mudouNoMeio}</Texto>
        ) : (
          <PaginasSeguintes
            rotulo={TEXTOS.carregarMais}
            erro={falha?.indice === item.indice ? falha.erro : null}
            carregando={carregando}
            aoCarregar={() => void carregarMais(item.indice)}
          />
        )}
      </View>
    )
  }

  return (
    <ListaEmCartao
      testID="relatorio-na-tela"
      consulta={resposta}
      itens={itens}
      chave={(item) => item.chave}
      desenhar={desenhar}
      separados
    >
      <Texto variante="suave">{relatorio.parametros}</Texto>
      <PedirOArquivo consulta={consulta} />
      {relatorio.resumo.length > 0 && (
        <Secao titulo={textos.resumo}>
          {relatorio.resumo.map(({ rotulo, valor, tipo }) => (
            <Linha key={rotulo} rotulo={rotulo} valor={comoTexto(tipo, valor) ?? '—'} />
          ))}
        </Secao>
      )}
      {vazio && <ListaVazia texto={textos.relatorioVazio} />}
    </ListaEmCartao>
  )
}

function CartaoDaLinha({ colunas, linha }: { colunas: TabelaNaTela['colunas']; linha: LinhaDaTabela }) {
  const { titulo, campos } = linhaComoCartao(colunas, linha)
  return (
    <Cartao testID="linha-do-relatorio">
      {titulo !== null && <Texto variante="forte">{titulo}</Texto>}
      {campos.map(({ rotulo, valor }) => (
        <Linha key={rotulo} rotulo={rotulo} valor={valor} />
      ))}
    </Cartao>
  )
}

/** O mesmo relatório em arquivo, nos formatos que a API oferece para ele. */
function PedirOArquivo({ consulta }: { consulta: ConsultaDeRelatorio }) {
  const tipos = useTipos()
  const pedir = usePedir()
  const conectado = useConectado()
  const formatos = tipos.data?.find((tipo) => tipo.codigo === consulta.tipo)?.formatos ?? []
  if (formatos.length === 0) return null
  return (
    <View style={estilos.arquivo}>
      <GrupoDeBotoes>
        {formatos.map((formato) => (
          <Botao
            key={formato}
            rotulo={textos.pedirEm(formato)}
            variante="secundario"
            aoTocar={() => pedir.mutate({ ...consulta, formato })}
            desabilitado={!conectado || pedir.isPending}
          />
        ))}
      </GrupoDeBotoes>
      {pedir.isSuccess && <Texto accessibilityRole="alert">{textos.pedidoNaFila}</Texto>}
      {pedir.isError && <Texto variante="erro">{mensagemDoErro(pedir.error)}</Texto>}
    </View>
  )
}

const estilos = StyleSheet.create({
  titulo: { gap: 6 },
  arquivo: { gap: 8 },
})
