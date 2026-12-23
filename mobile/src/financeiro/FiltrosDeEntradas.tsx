import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Texto } from '@/ui'

import {
  SEM_FILTROS_ENTRADAS,
  SITUACOES_DA_ENTRADA,
  useCategoriasEntrada,
  type FiltrosEntradas,
} from './consultas'
import { EstadoDaLista } from './EstadoDaLista'
import { textoDaSituacaoDaEntrada } from './rotulos'

function quantosAtivos(filtros: FiltrosEntradas): number {
  return (
    (filtros.situacao ? 1 : 0) +
    (filtros.categoriaId ? 1 : 0) +
    (filtros.de.trim() ? 1 : 0) +
    (filtros.ate.trim() ? 1 : 0)
  )
}

export function FiltrosDeEntradas({
  filtros,
  aoMudar,
}: {
  filtros: FiltrosEntradas
  aoMudar: (novos: FiltrosEntradas) => void
}) {
  const [aberto, definirAberto] = useState(false)
  const categorias = useCategoriasEntrada(true)
  const ativos = quantosAtivos(filtros)

  return (
    <View style={estilos.filtros}>
      <Botao
        rotulo={ativos > 0 ? TEXTOS.filtrosAtivos(ativos) : TEXTOS.filtros}
        variante="secundario"
        aoTocar={() => definirAberto((atual) => !atual)}
        testID="entradas-filtros"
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
          {SITUACOES_DA_ENTRADA.map((situacao) => (
            <ItemDeEscolha
              key={situacao}
              rotulo={textoDaSituacaoDaEntrada(situacao)}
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
            testID="entradas-filtro-de"
          />
          <Campo
            rotulo={TEXTOS.filtroAte}
            valor={filtros.ate}
            aoMudar={(ate) => aoMudar({ ...filtros, ate })}
            keyboardType="numbers-and-punctuation"
            placeholder={TEXTOS.dicaData}
            testID="entradas-filtro-ate"
          />
          <Botao
            rotulo={TEXTOS.limparFiltros}
            variante="secundario"
            aoTocar={() => aoMudar(SEM_FILTROS_ENTRADAS)}
            desabilitado={ativos === 0}
            testID="entradas-limpar-filtros"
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
