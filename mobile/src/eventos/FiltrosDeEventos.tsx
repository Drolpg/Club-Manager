import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { EstadoDaLista } from '@/financeiro/EstadoDaLista'
import { TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Texto } from '@/ui'

import {
  SEM_FILTROS_EVENTOS,
  SITUACOES_DO_EVENTO,
  useCategoriasDeEvento,
  type FiltrosEventos,
} from './consultas'
import { textoDaSituacaoDoEvento } from './rotulos'

function quantosAtivos(filtros: FiltrosEventos): number {
  return (
    (filtros.situacao ? 1 : 0) +
    (filtros.categoriaId ? 1 : 0) +
    (filtros.de.trim() ? 1 : 0) +
    (filtros.ate.trim() ? 1 : 0)
  )
}

export function FiltrosDeEventos({
  filtros,
  aoMudar,
}: {
  filtros: FiltrosEventos
  aoMudar: (novos: FiltrosEventos) => void
}) {
  const [aberto, definirAberto] = useState(false)
  const categorias = useCategoriasDeEvento(true)
  const ativos = quantosAtivos(filtros)

  return (
    <View style={estilos.filtros}>
      <Botao
        rotulo={ativos > 0 ? TEXTOS.filtrosAtivos(ativos) : TEXTOS.filtros}
        variante="secundario"
        aoTocar={() => definirAberto((atual) => !atual)}
        testID="eventos-filtros"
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
            testID="eventos-filtro-situacao-todas"
          />
          {SITUACOES_DO_EVENTO.map((situacao) => (
            <ItemDeEscolha
              key={situacao}
              rotulo={textoDaSituacaoDoEvento(situacao)}
              escolhido={filtros.situacao === situacao}
              aoEscolher={() => aoMudar({ ...filtros, situacao })}
              testID={`eventos-filtro-situacao-${situacao}`}
            />
          ))}
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.filtroCategoria}
          </Texto>
          <ItemDeEscolha
            rotulo={TEXTOS.filtroTodasAsCategorias}
            escolhido={filtros.categoriaId === null}
            aoEscolher={() => aoMudar({ ...filtros, categoriaId: null })}
            testID="eventos-filtro-categoria-todas"
          />
          <EstadoDaLista consulta={categorias} />
          {(categorias.data ?? []).map((categoria) => (
            <ItemDeEscolha
              key={categoria.id}
              rotulo={categoria.nome}
              escolhido={filtros.categoriaId === categoria.id}
              aoEscolher={() => aoMudar({ ...filtros, categoriaId: categoria.id })}
              testID={`eventos-filtro-categoria-${categoria.id}`}
            />
          ))}
          <Campo
            rotulo={TEXTOS.filtroDe}
            valor={filtros.de}
            aoMudar={(de) => aoMudar({ ...filtros, de })}
            keyboardType="numbers-and-punctuation"
            placeholder={TEXTOS.dicaData}
            testID="eventos-filtro-de"
          />
          <Campo
            rotulo={TEXTOS.filtroAte}
            valor={filtros.ate}
            aoMudar={(ate) => aoMudar({ ...filtros, ate })}
            keyboardType="numbers-and-punctuation"
            placeholder={TEXTOS.dicaData}
            testID="eventos-filtro-ate"
          />
          <Botao
            rotulo={TEXTOS.limparFiltros}
            variante="secundario"
            aoTocar={() => aoMudar(SEM_FILTROS_EVENTOS)}
            desabilitado={ativos === 0}
            testID="eventos-limpar-filtros"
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
