import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { CampoDeBusca, CamposDoPeriodo, PainelDeFiltros, useBuscaDigitada } from '@/ui'

import {
  ESTADOS_DO_LANCAMENTO,
  SEM_FILTROS_LANCAMENTOS,
  TIPOS_DO_LANCAMENTO,
  useCategoriasDosLancamentos,
  type FiltrosLancamentos,
} from './consultasDeSaidas'
import { EstadoDaLista } from './EstadoDaLista'
import { Grupo } from './FiltrosDeSaidas'
import { textoDoEstadoDoLancamento, textoDoTipoDoLancamento } from './rotulos'

function quantosAtivos(filtros: FiltrosLancamentos): number {
  return [
    filtros.tipo,
    filtros.estado,
    filtros.categoriaId,
    filtros.de.trim(),
    filtros.ate.trim(),
  ].filter(Boolean).length
}

// Só pede as categorias quando o painel abre.
function Categorias({
  escolhida,
  aoEscolher,
}: {
  escolhida: string | null
  aoEscolher: (id: string | null) => void
}) {
  const categorias = useCategoriasDosLancamentos(true)
  return (
    <>
      <Grupo
        titulo={TEXTOS.filtroCategoria}
        todas={TEXTOS.filtroTodasAsCategorias}
        escolhido={escolhida}
        opcoes={(categorias.data ?? []).map((c) => ({ valor: c.id, rotulo: c.nome }))}
        aoEscolher={aoEscolher}
        prefixo="lancamentos-categoria"
      />
      <EstadoDaLista consulta={categorias} />
    </>
  )
}

// O período invertido é avisado na hora; o erro da API no campo "Até" toma o lugar do aviso (RNF-16).
export function FiltrosDeLancamentos({
  filtros,
  aoMudar,
  errosDoPeriodo,
}: {
  filtros: FiltrosLancamentos
  aoMudar: (novos: FiltrosLancamentos) => void
  errosDoPeriodo: { de?: string[]; ate?: string[] }
}) {
  const [busca, definirBusca] = useBuscaDigitada(filtros.busca, (nova) =>
    aoMudar({ ...filtros, busca: nova }),
  )
  const ativos = quantosAtivos(filtros)

  return (
    <>
      <CampoDeBusca
        rotulo={TEXTOS.buscarNosLancamentos}
        valor={busca}
        aoMudar={definirBusca}
        testID="lancamentos-busca"
      />
      <PainelDeFiltros
        ativos={ativos}
        aoLimpar={() => {
          definirBusca('')
          aoMudar(SEM_FILTROS_LANCAMENTOS)
        }}
        podeLimpar={ativos > 0 || busca !== ''}
        prefixo="lancamentos"
      >
        <View style={estilos.painel}>
          <CamposDoPeriodo
            prontos={{ aoEscolher: (periodo) => aoMudar({ ...filtros, ...periodo }) }}
            de={{
              rotulo: TEXTOS.filtroDe,
              valor: filtros.de,
              aoMudar: (de) => aoMudar({ ...filtros, de }),
              erros: errosDoPeriodo.de,
              opcional: true,
              testID: 'lancamentos-filtro-de',
            }}
            ate={{
              rotulo: TEXTOS.filtroAte,
              valor: filtros.ate,
              aoMudar: (ate) => aoMudar({ ...filtros, ate }),
              erros: errosDoPeriodo.ate,
              opcional: true,
              testID: 'lancamentos-filtro-ate',
            }}
          />
          <Grupo
            titulo={TEXTOS.filtroTipo}
            todas={TEXTOS.filtroTodos}
            escolhido={filtros.tipo}
            opcoes={TIPOS_DO_LANCAMENTO.map((valor) => ({
              valor,
              rotulo: textoDoTipoDoLancamento(valor, null),
            }))}
            aoEscolher={(tipo) => aoMudar({ ...filtros, tipo })}
            prefixo="lancamentos-tipo"
          />
          <Grupo
            titulo={TEXTOS.filtroEstado}
            todas={TEXTOS.filtroTodos}
            escolhido={filtros.estado}
            opcoes={ESTADOS_DO_LANCAMENTO.map((valor) => ({
              valor,
              rotulo: textoDoEstadoDoLancamento(valor),
            }))}
            aoEscolher={(estado) => aoMudar({ ...filtros, estado })}
            prefixo="lancamentos-estado"
          />
          <Categorias
            escolhida={filtros.categoriaId}
            aoEscolher={(categoriaId) => aoMudar({ ...filtros, categoriaId })}
          />
        </View>
      </PainelDeFiltros>
    </>
  )
}

const estilos = StyleSheet.create({
  painel: { gap: 6 },
})
