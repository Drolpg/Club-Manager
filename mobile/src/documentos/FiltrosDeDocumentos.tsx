import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { EstadoDaLista } from '@/financeiro/EstadoDaLista'
import { TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Texto } from '@/ui'

import {
  SEM_FILTROS_DE_DOCUMENTOS,
  TIPOS_DE_DOCUMENTO,
  useReferenciasDaComunicacao,
  type FiltrosDeDocumentos as Filtros,
} from './consultas'
import { textoDoTipo } from './rotulos'

// A pausa depois da última letra do título, para a lista não ser consultada a cada tecla.
const PAUSA_DO_TITULO_MS = 400

function quantosAtivos(filtros: Filtros): number {
  return (
    (filtros.categoriaId ? 1 : 0) +
    (filtros.tipo ? 1 : 0) +
    (filtros.titulo.trim() ? 1 : 0) +
    (filtros.arquivados ? 1 : 0)
  )
}

export function FiltrosDeDocumentos({
  filtros,
  aoMudar,
}: {
  filtros: Filtros
  aoMudar: (novos: Filtros) => void
}) {
  const [aberto, definirAberto] = useState(false)
  const [titulo, definirTitulo] = useState(filtros.titulo)
  const categorias = useReferenciasDaComunicacao(true)
  const ativos = quantosAtivos(filtros)
  const atuais = useRef(filtros)
  atuais.current = filtros

  // O título digitado só vira filtro depois da pausa; os demais filtros valem na hora.
  useEffect(() => {
    if (titulo === atuais.current.titulo) return
    const espera = setTimeout(() => aoMudar({ ...atuais.current, titulo }), PAUSA_DO_TITULO_MS)
    return () => clearTimeout(espera)
  }, [titulo, aoMudar])

  return (
    <View style={estilos.filtros}>
      <Botao
        rotulo={ativos > 0 ? TEXTOS.filtrosAtivos(ativos) : TEXTOS.filtros}
        variante="secundario"
        aoTocar={() => definirAberto((atual) => !atual)}
        testID="documentos-filtros"
      />
      {aberto && (
        <View style={estilos.painel}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.filtroCategoria}
          </Texto>
          <ItemDeEscolha
            rotulo={TEXTOS.filtroTodasAsCategorias}
            escolhido={filtros.categoriaId === null}
            aoEscolher={() => aoMudar({ ...filtros, categoriaId: null })}
            testID="documentos-filtro-categoria-todas"
          />
          <EstadoDaLista consulta={categorias} />
          {(categorias.data?.categorias ?? []).map((categoria) => (
            <ItemDeEscolha
              key={categoria.id}
              rotulo={categoria.nome}
              escolhido={filtros.categoriaId === categoria.id}
              aoEscolher={() => aoMudar({ ...filtros, categoriaId: categoria.id })}
              testID={`documentos-filtro-categoria-${categoria.id}`}
            />
          ))}
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.filtroTipo}
          </Texto>
          <ItemDeEscolha
            rotulo={TEXTOS.filtroTodosOsTipos}
            escolhido={filtros.tipo === null}
            aoEscolher={() => aoMudar({ ...filtros, tipo: null })}
            testID="documentos-filtro-tipo-todos"
          />
          {TIPOS_DE_DOCUMENTO.map((tipo) => (
            <ItemDeEscolha
              key={tipo}
              rotulo={textoDoTipo(tipo)}
              escolhido={filtros.tipo === tipo}
              aoEscolher={() => aoMudar({ ...filtros, tipo })}
              testID={`documentos-filtro-tipo-${tipo}`}
            />
          ))}
          <Campo
            rotulo={TEXTOS.campoTituloDoDocumento}
            valor={titulo}
            aoMudar={definirTitulo}
            testID="documentos-filtro-titulo"
          />
          <ItemDeEscolha
            rotulo={TEXTOS.filtroArquivados}
            escolhido={filtros.arquivados}
            aoEscolher={() => aoMudar({ ...filtros, arquivados: !filtros.arquivados })}
            testID="documentos-filtro-arquivados"
          />
          <Botao
            rotulo={TEXTOS.limparFiltros}
            variante="secundario"
            aoTocar={() => {
              definirTitulo('')
              aoMudar(SEM_FILTROS_DE_DOCUMENTOS)
            }}
            desabilitado={ativos === 0 && titulo === ''}
            testID="documentos-limpar-filtros"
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
