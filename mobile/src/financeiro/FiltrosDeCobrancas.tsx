import { useState } from 'react'
import { StyleSheet, Switch, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Texto } from '@/ui'

import {
  SEM_FILTROS_GESTAO,
  SEM_FILTROS_MINHAS,
  SITUACOES_DA_COBRANCA,
  useCategoriasEntrada,
  type FiltrosCobrancasGestao,
  type FiltrosMinhasCobrancas,
} from './consultas'
import { EstadoDaLista } from './EstadoDaLista'
import { textoDaSituacaoDaCobranca } from './rotulos'

export function FiltrosMinhas({
  filtros,
  aoMudar,
}: {
  filtros: FiltrosMinhasCobrancas
  aoMudar: (novos: FiltrosMinhasCobrancas) => void
}) {
  const [aberto, definirAberto] = useState(false)
  const ativos = filtros.situacao ? 1 : 0
  return (
    <View style={estilos.filtros}>
      <Botao
        rotulo={ativos > 0 ? TEXTOS.filtrosAtivos(ativos) : TEXTOS.filtros}
        variante="secundario"
        aoTocar={() => definirAberto((atual) => !atual)}
        testID="minhas-cobrancas-filtros"
      />
      {aberto && (
        <View style={estilos.painel}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.filtroSituacao}
          </Texto>
          <ItemDeEscolha
            rotulo={TEXTOS.filtroTodasAsSituacoes}
            escolhido={filtros.situacao === null}
            aoEscolher={() => aoMudar({ situacao: null })}
          />
          {SITUACOES_DA_COBRANCA.map((situacao) => (
            <ItemDeEscolha
              key={situacao}
              rotulo={textoDaSituacaoDaCobranca(situacao)}
              escolhido={filtros.situacao === situacao}
              aoEscolher={() => aoMudar({ situacao })}
            />
          ))}
          <Botao
            rotulo={TEXTOS.limparFiltros}
            variante="secundario"
            aoTocar={() => aoMudar(SEM_FILTROS_MINHAS)}
            desabilitado={ativos === 0}
            testID="minhas-cobrancas-limpar-filtros"
          />
        </View>
      )}
    </View>
  )
}

function quantosAtivosGestao(filtros: FiltrosCobrancasGestao): number {
  return (
    (filtros.situacao ? 1 : 0) +
    (filtros.categoriaId ? 1 : 0) +
    (filtros.de.trim() ? 1 : 0) +
    (filtros.ate.trim() ? 1 : 0) +
    (filtros.inadimplentes ? 1 : 0)
  )
}

export function FiltrosGestao({
  filtros,
  aoMudar,
}: {
  filtros: FiltrosCobrancasGestao
  aoMudar: (novos: FiltrosCobrancasGestao) => void
}) {
  const [aberto, definirAberto] = useState(false)
  const categorias = useCategoriasEntrada(true)
  const ativos = quantosAtivosGestao(filtros)

  return (
    <View style={estilos.filtros}>
      <Botao
        rotulo={ativos > 0 ? TEXTOS.filtrosAtivos(ativos) : TEXTOS.filtros}
        variante="secundario"
        aoTocar={() => definirAberto((atual) => !atual)}
        testID="cobrancas-filtros"
      />
      {aberto && (
        <View style={estilos.painel}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.filtroSituacao}
          </Texto>
          <ItemDeEscolha
            rotulo={TEXTOS.filtroTodasAsSituacoes}
            escolhido={filtros.situacao === null}
            aoEscolher={() => aoMudar({ ...filtros, situacao: null })}
          />
          {SITUACOES_DA_COBRANCA.map((situacao) => (
            <ItemDeEscolha
              key={situacao}
              rotulo={textoDaSituacaoDaCobranca(situacao)}
              escolhido={filtros.situacao === situacao}
              aoEscolher={() => aoMudar({ ...filtros, situacao })}
            />
          ))}
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.filtroCategoria}
          </Texto>
          <ItemDeEscolha
            rotulo={TEXTOS.filtroTodasAsCategorias}
            escolhido={filtros.categoriaId === null}
            aoEscolher={() => aoMudar({ ...filtros, categoriaId: null })}
          />
          <EstadoDaLista consulta={categorias} />
          {(categorias.data ?? []).map((categoria) => (
            <ItemDeEscolha
              key={categoria.id}
              rotulo={categoria.nome}
              escolhido={filtros.categoriaId === categoria.id}
              aoEscolher={() => aoMudar({ ...filtros, categoriaId: categoria.id })}
            />
          ))}
          <Campo
            rotulo={TEXTOS.filtroDe}
            valor={filtros.de}
            aoMudar={(de) => aoMudar({ ...filtros, de })}
            keyboardType="numbers-and-punctuation"
            placeholder={TEXTOS.dicaData}
            testID="cobrancas-filtro-de"
          />
          <Campo
            rotulo={TEXTOS.filtroAte}
            valor={filtros.ate}
            aoMudar={(ate) => aoMudar({ ...filtros, ate })}
            keyboardType="numbers-and-punctuation"
            placeholder={TEXTOS.dicaData}
            testID="cobrancas-filtro-ate"
          />
          <View style={estilos.linha}>
            <Texto>{TEXTOS.soInadimplentes}</Texto>
            <Switch
              accessibilityLabel={TEXTOS.soInadimplentes}
              value={filtros.inadimplentes}
              onValueChange={(inadimplentes) => aoMudar({ ...filtros, inadimplentes })}
              testID="cobrancas-so-inadimplentes"
            />
          </View>
          <Botao
            rotulo={TEXTOS.limparFiltros}
            variante="secundario"
            aoTocar={() => aoMudar(SEM_FILTROS_GESTAO)}
            desabilitado={ativos === 0}
            testID="cobrancas-limpar-filtros"
          />
        </View>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  filtros: { gap: 8 },
  painel: { gap: 6 },
  linha: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
