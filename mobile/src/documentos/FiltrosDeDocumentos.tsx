import { StyleSheet, View } from 'react-native'

import { EstadoDaLista } from '@/financeiro/EstadoDaLista'
import { TEXTOS } from '@/textos'
import { CampoDeBusca, ItemDeEscolha, PainelDeFiltros, Texto, useBuscaDigitada } from '@/ui'

import {
  SEM_FILTROS_DE_DOCUMENTOS,
  tituloDigitado,
  TIPOS_DE_DOCUMENTO,
  useReferenciasDaComunicacao,
  type FiltrosDeDocumentos as Filtros,
} from './consultas'
import { textoDoTipo } from './rotulos'

function quantosAtivos(filtros: Filtros): number {
  return (
    (filtros.categoriaId ? 1 : 0) +
    (filtros.tipo ? 1 : 0) +
    (filtros.titulo.trim() ? 1 : 0) +
    (filtros.arquivados ? 1 : 0)
  )
}

// A busca por título fica à vista; categoria, tipo e arquivados, no painel.
export function FiltrosDeDocumentos({
  filtros,
  aoMudar,
}: {
  filtros: Filtros
  aoMudar: (novos: Filtros) => void
}) {
  const [titulo, definirTitulo] = useBuscaDigitada(
    filtros.titulo,
    (novo) => aoMudar({ ...filtros, titulo: novo }),
    tituloDigitado,
  )
  const categorias = useReferenciasDaComunicacao(true)
  const ativos = quantosAtivos(filtros)

  return (
    <>
      <CampoDeBusca
        rotulo={TEXTOS.buscarPorTitulo}
        valor={titulo}
        aoMudar={definirTitulo}
        testID="documentos-filtro-titulo"
      />
      <PainelDeFiltros
        ativos={ativos}
        aoLimpar={() => {
          definirTitulo('')
          aoMudar(SEM_FILTROS_DE_DOCUMENTOS)
        }}
        podeLimpar={ativos > 0 || titulo !== ''}
        prefixo="documentos"
      >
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
            <ItemDeEscolha
              rotulo={TEXTOS.filtroArquivados}
              escolhido={filtros.arquivados}
              aoEscolher={() => aoMudar({ ...filtros, arquivados: !filtros.arquivados })}
              testID="documentos-filtro-arquivados"
            />
          </View>
      </PainelDeFiltros>
    </>
  )
}

const estilos = StyleSheet.create({
  painel: { gap: 6 },
})
