import { StyleSheet, View } from 'react-native'

import { EstadoDaLista } from '@/financeiro/EstadoDaLista'
import { TEXTOS } from '@/textos'
import {
  CampoDeBusca,
  CamposDoPeriodo,
  ItemDeEscolha,
  PainelDeFiltros,
  Texto,
  useBuscaDigitada,
} from '@/ui'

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
  const categorias = useCategoriasDeEvento(true)
  const [busca, definirBusca] = useBuscaDigitada(filtros.busca, (nova) =>
    aoMudar({ ...filtros, busca: nova }),
  )
  const ativos = quantosAtivos(filtros)

  return (
    <>
      <CampoDeBusca
        rotulo={TEXTOS.buscarPorTituloOuLocal}
        valor={busca}
        aoMudar={definirBusca}
        testID="eventos-busca"
      />
      <PainelDeFiltros
        ativos={ativos}
        aoLimpar={() => {
          definirBusca('')
          aoMudar(SEM_FILTROS_EVENTOS)
        }}
        podeLimpar={ativos > 0 || busca !== ''}
        prefixo="eventos"
      >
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
            <CamposDoPeriodo
              prontos={{ aoEscolher: (periodo) => aoMudar({ ...filtros, ...periodo }) }}
              de={{
                rotulo: TEXTOS.filtroDe,
                valor: filtros.de,
                aoMudar: (de) => aoMudar({ ...filtros, de }),
                opcional: true,
                testID: 'eventos-filtro-de',
              }}
              ate={{
                rotulo: TEXTOS.filtroAte,
                valor: filtros.ate,
                aoMudar: (ate) => aoMudar({ ...filtros, ate }),
                opcional: true,
                testID: 'eventos-filtro-ate',
              }}
            />
          </View>
      </PainelDeFiltros>
    </>
  )
}

const estilos = StyleSheet.create({
  painel: { gap: 6 },
})
