import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { nomeLegivelDoAnexo } from '@/arquivos/nomeLegivel'
import { mudou } from '@/envio/descarte'
import { errosPorCampo, TEXTOS } from '@/textos'
import { Botao, Campo, CampoDeEscolha, Cartao, ErrosDoCampo, Texto } from '@/ui'

import { AprovadorIndicado } from './AprovadorIndicado'
import type { useReferenciasDeGastos } from './consultasDeSaidas'
import {
  EscolhaDeComprovante,
  useEscolhaDoComprovante,
  type EscolhaDoComprovante,
} from './EscolhaDeComprovante'
import { errosDosItens } from './errosDoGasto'
import { ItensDoGasto, type ItemDigitado } from './ItensDoGasto'

/** Os usos do formulário do gasto e o que cada um mostra; o orçamento de evento também é um gasto. */
export type UsoDoGasto = 'gasto' | 'complemento' | 'versao' | 'versao_do_complemento' | 'orcamento'

const LIMITE_DESCRICAO = 200
const LIMITE_JUSTIFICATIVA = 1000

interface Inicial {
  descricao?: string
  categoriaId?: string | null
  setorId?: string | null
  itens?: { descricao: string; valor: string }[]
}

export interface EstadoDoGasto {
  descricao: string
  definirDescricao: (valor: string) => void
  categoriaId: string | null
  definirCategoriaId: (id: string) => void
  setorId: string | null
  definirSetorId: (id: string) => void
  itens: ItemDigitado[]
  definirItens: (itens: ItemDigitado[]) => void
  adicionarItem: () => void
  aprovadorId: string | null
  definirAprovadorId: (id: string) => void
  justificativa: string
  definirJustificativa: (valor: string) => void
  cotacao: EscolhaDoComprovante
  /** Tem algo que a pessoa pôs e que ainda não foi enviado. */
  preenchido: boolean
}

export function useEstadoDoGasto(
  inicial: Inicial = {},
  cotacaoInicial: ComprovanteEscolhido | null = null,
  erroDaCotacao: string | null = null,
): EstadoDoGasto {
  const proxima = useRef(1)
  const novoItem = (descricao = '', valor = ''): ItemDigitado => ({
    chave: proxima.current++,
    descricao,
    valor,
  })
  const [descricao, definirDescricao] = useState(inicial.descricao ?? '')
  const [categoriaId, definirCategoriaId] = useState<string | null>(inicial.categoriaId ?? null)
  const [setorId, definirSetorId] = useState<string | null>(inicial.setorId ?? null)
  const [itens, definirItens] = useState<ItemDigitado[]>(() =>
    inicial.itens?.length ? inicial.itens.map((item) => novoItem(item.descricao, item.valor)) : [novoItem()],
  )
  const [aprovadorId, definirAprovadorId] = useState<string | null>(null)
  const [justificativa, definirJustificativa] = useState('')
  const cotacao = useEscolhaDoComprovante(cotacaoInicial, erroDaCotacao)
  const digitados = {
    descricao,
    categoriaId,
    setorId,
    // Uma linha a mais, ainda vazia, não é nada a perder.
    itens: itens.flatMap((item) => (item.descricao || item.valor ? [[item.descricao, item.valor]] : [])),
    aprovadorId,
    justificativa,
  }
  const [iniciais] = useState(digitados)
  return {
    descricao,
    definirDescricao,
    categoriaId,
    definirCategoriaId,
    setorId,
    definirSetorId,
    itens,
    definirItens,
    adicionarItem: () => definirItens((atuais) => [...atuais, novoItem()]),
    aprovadorId,
    definirAprovadorId,
    justificativa,
    definirJustificativa,
    cotacao,
    preenchido: mudou(digitados, iniciais) || cotacao.comprovante !== null,
  }
}

// Os campos do gasto nos seus usos (RF-073, RF-079, RF-086, RF-163). O formulário não soma itens nem total,
// e as listas vêm da API (RNF-16).
export function CamposDoGasto({
  uso,
  estado,
  referencias,
  erro,
  prefixo,
  cotacaoMantida,
  podeTrocarCotacao = false,
  comJustificativa = false,
  emCartoes = false,
}: {
  uso: UsoDoGasto
  estado: EstadoDoGasto
  referencias: NonNullable<ReturnType<typeof useReferenciasDeGastos>['data']>
  erro: unknown
  prefixo: string
  cotacaoMantida?: string | null
  /** Numa versão nova, trocar a cotação ou anexar a primeira. */
  podeTrocarCotacao?: boolean
  comJustificativa?: boolean
  /** Cada parte num cartão, quando o formulário é a tela inteira. */
  emCartoes?: boolean
}) {
  const campos = errosPorCampo(erro)
  const comCategoriaESetor = uso === 'gasto' || uso === 'versao' || uso === 'orcamento'
  const comCotacao = uso === 'gasto' || uso === 'complemento' || uso === 'orcamento'
  const rotuloDaDescricao =
    uso === 'complemento'
      ? TEXTOS.campoDescricaoDoComplemento
      : uso === 'orcamento'
        ? TEXTOS.campoDescricaoDoOrcamento
        : TEXTOS.campoDescricaoGeral
  const errosDaCotacao = [...(campos.arquivo ?? []), ...(campos.cotacao_id ?? [])]
  const ativos = (lista: { id: string; nome: string }[], id: string | null) =>
    id && lista.some((item) => item.id === id) ? id : null

  const descricao = (
    <Campo
      rotulo={rotuloDaDescricao}
      valor={estado.descricao}
      aoMudar={estado.definirDescricao}
      maxLength={LIMITE_DESCRICAO}
      erros={campos.descricao}
      testID={`${prefixo}-descricao`}
    />
  )

  return (
    <View style={emCartoes ? estilos.cartoes : estilos.grupo}>
      {emCartoes ? <Cartao>{descricao}</Cartao> : descricao}
      {comCategoriaESetor && (
        <>
          <CampoDeEscolha
            titulo={TEXTOS.campoCategoriaDeSaida}
            opcoes={referencias.categorias_saida}
            escolhido={ativos(referencias.categorias_saida, estado.categoriaId)}
            aoEscolher={estado.definirCategoriaId}
            erros={campos.categoria_id}
            prefixo={`${prefixo}-categoria`}
            emCartao={emCartoes}
          />
          <CampoDeEscolha
            titulo={TEXTOS.campoSetor}
            opcoes={referencias.setores}
            escolhido={ativos(referencias.setores, estado.setorId)}
            aoEscolher={estado.definirSetorId}
            erros={campos.setor_id}
            prefixo={`${prefixo}-setor`}
            emCartao={emCartoes}
          />
        </>
      )}
      <ItensDoGasto
        itens={estado.itens}
        aoMudar={estado.definirItens}
        aoAdicionar={estado.adicionarItem}
        erros={errosDosItens(erro)}
        prefixo={prefixo}
        emCartao={emCartoes}
      />
      {comCotacao && (
        <EscolhaDeComprovante
          escolha={estado.cotacao}
          rotulo={TEXTOS.campoCotacaoOpcional}
          erros={errosDaCotacao}
          prefixo={prefixo}
          textoEscolhido={TEXTOS.cotacaoEscolhida}
          emCartao={emCartoes}
        />
      )}
      {podeTrocarCotacao && (
        <CotacaoDaVersaoNova
          escolha={estado.cotacao}
          mantida={cotacaoMantida ?? null}
          erros={errosDaCotacao}
          prefixo={prefixo}
        />
      )}
      {/* Nulo é "sem cotação"; vazio é cotação sem nome, e a linha continua. */}
      {!comCotacao && !podeTrocarCotacao && cotacaoMantida != null && (
        <CotacaoMantida nome={cotacaoMantida} />
      )}
      {comCotacao && referencias.precisa_indicar_aprovador && (
        <AprovadorIndicado
          elegiveis={referencias.aprovadores_elegiveis}
          escolhido={estado.aprovadorId}
          aoEscolher={estado.definirAprovadorId}
          prefixo={prefixo}
          emCartao={emCartoes}
        />
      )}
      {comJustificativa && (
        <Campo
          rotulo={TEXTOS.campoJustificativaOpcional}
          valor={estado.justificativa}
          aoMudar={estado.definirJustificativa}
          multiline
          maxLength={LIMITE_JUSTIFICATIVA}
          erros={campos.justificativa}
          testID={`${prefixo}-justificativa`}
        />
      )}
    </View>
  )
}

function CotacaoMantida({ nome }: { nome: string }) {
  return <Texto variante="suave">{TEXTOS.cotacaoMantida(nomeLegivelDoAnexo(nome))}</Texto>
}

// A cotação da versão anterior vale até a pessoa escolher outro arquivo: remover a escolha volta a ela.
function CotacaoDaVersaoNova({
  escolha,
  mantida,
  erros,
  prefixo,
}: {
  escolha: EscolhaDoComprovante
  mantida: string | null
  erros: string[]
  prefixo: string
}) {
  const { comprovante, trocando, erroMidia } = escolha
  const semEscolha = mantida !== null && comprovante === null
  if (semEscolha && !trocando) {
    return (
      <View style={estilos.grupo} testID={`${prefixo}-comprovante`}>
        <CotacaoMantida nome={mantida} />
        <Botao
          rotulo={TEXTOS.trocarCotacao}
          variante="secundario"
          aoTocar={escolha.trocar}
          testID={`${prefixo}-trocar-cotacao`}
        />
        <ErrosDoCampo erros={erroMidia ? [erroMidia, ...erros] : erros} />
      </View>
    )
  }
  return (
    <View style={estilos.grupo}>
      {semEscolha && <CotacaoMantida nome={mantida} />}
      <EscolhaDeComprovante
        escolha={escolha}
        rotulo={TEXTOS.campoCotacaoOpcional}
        erros={erros}
        prefixo={prefixo}
        textoEscolhido={TEXTOS.cotacaoEscolhida}
      />
      {semEscolha && (
        <Botao
          rotulo={TEXTOS.manterCotacao}
          variante="secundario"
          aoTocar={escolha.remover}
          testID={`${prefixo}-manter-cotacao`}
        />
      )}
    </View>
  )
}

const estilos = StyleSheet.create({ grupo: { gap: 8 }, cartoes: { gap: 14 } })
