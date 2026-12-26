import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { ErrosDoCampo } from './ErrosDoCampo'
import { GrupoDoFormulario } from './GrupoDoFormulario'
import type { Explicacao } from './IconeDeInformacao'
import { ItemDeEscolha } from './ItemDeEscolha'
import { SeletorDeOpcao } from './SeletorDeOpcao'
import { Texto } from './Texto'

// Com mais opções que isto, a lista aberta empurraria o resto do formulário para longe.
export const MAXIMO_DE_OPCOES_ABERTAS = 4

export interface OpcaoDoCampo<Id> {
  id: Id
  nome: string
  observacao?: string
  testID?: string
}

interface Props<Id> {
  titulo: string
  informacao?: Explicacao
  opcoes: readonly OpcaoDoCampo<Id>[]
  escolhido: Id | null
  aoEscolher: (id: Id) => void
  /** O que dizer enquanto nada foi escolhido. */
  dica?: string
  erros?: readonly string[] | undefined
  /** O `testID` do campo e, com o ID, o de cada opção que não trouxer o seu. */
  prefixo: string
  emCartao?: boolean
  /** Uma busca pelo nome, quando a lista não fica aberta. */
  busca?: { rotulo: string; vazio: string; testID: string }
  /** O carregamento ou a falha das opções que faltam. */
  children?: ReactNode
}

/**
 * A escolha única de um formulário: poucas opções ficam à vista; muitas viram um campo que mostra a escolhida
 * e abre a lista ao toque. O ID nulo é a opção que quer dizer "nenhuma" ou "a padrão".
 */
export function CampoDeEscolha<Id extends string | null>(props: Props<Id>) {
  const { titulo, informacao, opcoes, escolhido, aoEscolher, dica, erros, prefixo } = props
  const { emCartao, busca, children } = props
  const comTestID = opcoes.map((opcao) => ({
    ...opcao,
    testID: opcao.testID ?? `${prefixo}-${opcao.id}`,
  }))
  const semEscolha = !opcoes.some((opcao) => opcao.id === escolhido)
  return (
    <GrupoDoFormulario titulo={titulo} informacao={informacao} emCartao={emCartao}>
      {opcoes.length > MAXIMO_DE_OPCOES_ABERTAS ? (
        <SeletorDeOpcao
          rotulo={titulo}
          semRotulo
          opcoes={comTestID.map(({ id, ...opcao }) => ({ ...opcao, valor: id ?? '' }))}
          valor={escolhido ?? ''}
          aoEscolher={(valor) => {
            const opcao = opcoes.find(({ id }) => (id ?? '') === valor)
            if (opcao) aoEscolher(opcao.id)
          }}
          semEscolha={dica}
          comErro={Boolean(erros?.length)}
          pesquisavel={busca !== undefined}
          rotuloDaBusca={busca?.rotulo}
          textoVazio={busca?.vazio}
          testIDBusca={busca?.testID}
          testID={prefixo}
        />
      ) : (
        <>
          {dica !== undefined && semEscolha && opcoes.length > 0 && <Texto variante="suave">{dica}</Texto>}
          {comTestID.length > 0 && (
            <View style={estilos.opcoes} testID={`${prefixo}-opcoes`}>
              {comTestID.map(({ id, nome, observacao, testID }) => (
                <ItemDeEscolha
                  key={id ?? ''}
                  rotulo={nome}
                  observacao={observacao}
                  escolhido={id === escolhido}
                  aoEscolher={() => aoEscolher(id)}
                  testID={testID}
                />
              ))}
            </View>
          )}
        </>
      )}
      {children}
      <ErrosDoCampo erros={erros} />
    </GrupoDoFormulario>
  )
}

const estilos = StyleSheet.create({ opcoes: { gap: 4 } })
