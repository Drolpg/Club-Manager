import { StyleSheet, View } from 'react-native'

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
  const categorias = useCategoriasEntrada(true)
  const [busca, definirBusca] = useBuscaDigitada(filtros.busca, (nova) =>
    aoMudar({ ...filtros, busca: nova }),
  )
  const ativos = quantosAtivos(filtros)

  return (
    <>
      <CampoDeBusca
        rotulo={TEXTOS.buscarPorOrigem}
        valor={busca}
        aoMudar={definirBusca}
        testID="entradas-busca"
      />
      <PainelDeFiltros
        ativos={ativos}
        aoLimpar={() => {
          definirBusca('')
          aoMudar(SEM_FILTROS_ENTRADAS)
        }}
        podeLimpar={ativos > 0 || busca !== ''}
        prefixo="entradas"
      >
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
          <CamposDoPeriodo
            prontos={{ aoEscolher: (periodo) => aoMudar({ ...filtros, ...periodo }) }}
            de={{
              rotulo: TEXTOS.filtroDe,
              valor: filtros.de,
              aoMudar: (de) => aoMudar({ ...filtros, de }),
              opcional: true,
              testID: 'entradas-filtro-de',
            }}
            ate={{
              rotulo: TEXTOS.filtroAte,
              valor: filtros.ate,
              aoMudar: (ate) => aoMudar({ ...filtros, ate }),
              opcional: true,
              testID: 'entradas-filtro-ate',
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
