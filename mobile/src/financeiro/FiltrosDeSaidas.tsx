import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Texto } from '@/ui'
import { correspondeBusca } from '@/ui/normalizarBusca'

import {
  FILAS_DA_SAIDA,
  SEM_FILTROS_SAIDAS,
  SITUACOES_DA_SAIDA,
  useReferenciasDeGastos,
  type FiltrosSaidas,
} from './consultasDeSaidas'
import { EstadoDaLista } from './EstadoDaLista'
import { textoDaSituacaoDaSaida } from './rotulos'

// A fila escolhida não conta como filtro: ela é a visão da lista, e "Limpar filtros" a mantém.
function quantosAtivos(filtros: FiltrosSaidas): number {
  return [
    filtros.situacao,
    filtros.categoriaId,
    filtros.setorId,
    filtros.solicitanteId,
    filtros.de.trim(),
    filtros.ate.trim(),
  ].filter(Boolean).length
}

export function Grupo<T extends string>({
  titulo,
  todas,
  escolhido,
  opcoes,
  aoEscolher,
  prefixo,
  busca,
}: {
  titulo: string
  todas: string
  escolhido: T | null
  opcoes: { valor: T; rotulo: string }[]
  aoEscolher: (valor: T | null) => void
  prefixo: string
  busca?: { valor: string; aoMudar: (valor: string) => void; testID: string }
}) {
  const filtradas = busca ? opcoes.filter((o) => correspondeBusca(o.rotulo, busca.valor)) : opcoes
  return (
    <>
      <Texto variante="subtitulo" accessibilityRole="header">
        {titulo}
      </Texto>
      {busca && (
        <Campo
          rotulo={TEXTOS.buscarPessoa}
          valor={busca.valor}
          aoMudar={busca.aoMudar}
          testID={busca.testID}
        />
      )}
      <ItemDeEscolha
        rotulo={todas}
        escolhido={escolhido === null}
        aoEscolher={() => aoEscolher(null)}
        testID={`${prefixo}-todas`}
      />
      {filtradas.map((opcao) => (
        <ItemDeEscolha
          key={opcao.valor}
          rotulo={opcao.rotulo}
          escolhido={escolhido === opcao.valor}
          aoEscolher={() => aoEscolher(opcao.valor)}
          testID={`${prefixo}-${opcao.valor}`}
        />
      ))}
      {busca && filtradas.length === 0 && busca.valor.trim().length > 0 && (
        <Texto variante="suave">{TEXTOS.nenhumaPessoaEncontrada}</Texto>
      )}
    </>
  )
}

export function FiltrosDeSaidas({
  filtros,
  aoMudar,
}: {
  filtros: FiltrosSaidas
  aoMudar: (novos: FiltrosSaidas) => void
}) {
  const [aberto, definirAberto] = useState(false)
  const [buscaSolicitante, definirBuscaSolicitante] = useState('')
  const referencias = useReferenciasDeGastos(aberto)
  const ativos = quantosAtivos(filtros)

  return (
    <View style={estilos.filtros}>
      <Texto variante="subtitulo" accessibilityRole="header">
        {TEXTOS.filas}
      </Texto>
      {FILAS_DA_SAIDA.map((fila) => (
        <ItemDeEscolha
          key={fila}
          rotulo={TEXTOS.filasDaSaida[fila] ?? fila}
          escolhido={filtros.fila === fila}
          aoEscolher={() => aoMudar({ ...filtros, fila })}
          testID={`saidas-fila-${fila}`}
        />
      ))}
      <Botao
        rotulo={ativos > 0 ? TEXTOS.filtrosAtivos(ativos) : TEXTOS.filtros}
        variante="secundario"
        aoTocar={() => definirAberto((atual) => !atual)}
        testID="saidas-filtros"
      />
      {aberto && (
        <View style={estilos.painel}>
          <Grupo
            titulo={TEXTOS.filtroSituacao}
            todas={TEXTOS.filtroTodasAsSituacoes}
            escolhido={filtros.situacao}
            opcoes={SITUACOES_DA_SAIDA.map((valor) => ({ valor, rotulo: textoDaSituacaoDaSaida(valor) }))}
            aoEscolher={(situacao) => aoMudar({ ...filtros, situacao })}
            prefixo="saidas-situacao"
          />
          {/* Uma vez só: categoria, setor e solicitante vêm da mesma consulta. */}
          <EstadoDaLista consulta={referencias} />
          <Grupo
            titulo={TEXTOS.filtroCategoria}
            todas={TEXTOS.filtroTodasAsCategorias}
            escolhido={filtros.categoriaId}
            opcoes={(referencias.data?.categorias_saida ?? []).map((c) => ({ valor: c.id, rotulo: c.nome }))}
            aoEscolher={(categoriaId) => aoMudar({ ...filtros, categoriaId })}
            prefixo="saidas-categoria"
          />
          <Grupo
            titulo={TEXTOS.filtroSetor}
            todas={TEXTOS.filtroTodos}
            escolhido={filtros.setorId}
            opcoes={(referencias.data?.setores ?? []).map((s) => ({ valor: s.id, rotulo: s.nome }))}
            aoEscolher={(setorId) => aoMudar({ ...filtros, setorId })}
            prefixo="saidas-setor"
          />
          <Grupo
            titulo={TEXTOS.filtroSolicitante}
            todas={TEXTOS.filtroTodos}
            escolhido={filtros.solicitanteId}
            opcoes={(referencias.data?.diretores_ativos ?? []).map((p) => ({ valor: p.id, rotulo: p.nome }))}
            aoEscolher={(solicitanteId) => aoMudar({ ...filtros, solicitanteId })}
            prefixo="saidas-solicitante"
            busca={{
              valor: buscaSolicitante,
              aoMudar: definirBuscaSolicitante,
              testID: 'saidas-solicitante-busca',
            }}
          />
          <Campo
            rotulo={TEXTOS.filtroDe}
            valor={filtros.de}
            aoMudar={(de) => aoMudar({ ...filtros, de })}
            keyboardType="numbers-and-punctuation"
            placeholder={TEXTOS.dicaData}
            testID="saidas-filtro-de"
          />
          <Campo
            rotulo={TEXTOS.filtroAte}
            valor={filtros.ate}
            aoMudar={(ate) => aoMudar({ ...filtros, ate })}
            keyboardType="numbers-and-punctuation"
            placeholder={TEXTOS.dicaData}
            testID="saidas-filtro-ate"
          />
          <Botao
            rotulo={TEXTOS.limparFiltros}
            variante="secundario"
            aoTocar={() => {
              definirBuscaSolicitante('')
              aoMudar({ ...SEM_FILTROS_SAIDAS, fila: filtros.fila })
            }}
            desabilitado={ativos === 0}
            testID="saidas-limpar-filtros"
          />
        </View>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  filtros: { gap: 8 },
  painel: { gap: 6 },
})
