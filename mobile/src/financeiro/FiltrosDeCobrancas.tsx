import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import {
  CampoDeBusca,
  CamposDoPeriodo,
  Interruptor,
  ItemDeEscolha,
  PainelDeFiltros,
  Texto,
  useBuscaDigitada,
} from '@/ui'

import {
  SEM_FILTROS_GESTAO,
  SEM_FILTROS_MINHAS,
  SITUACOES_DA_COBRANCA,
  useCategoriasEntrada,
  usePessoasEscolha,
  type FiltrosCobrancasGestao,
  type FiltrosMinhasCobrancas,
} from './consultas'
import { EstadoDaLista } from './EstadoDaLista'
import { Grupo } from './FiltrosDeSaidas'
import { textoDaSituacaoDaCobranca } from './rotulos'

export function FiltrosMinhas({
  filtros,
  aoMudar,
}: {
  filtros: FiltrosMinhasCobrancas
  aoMudar: (novos: FiltrosMinhasCobrancas) => void
}) {
  const ativos = filtros.situacao ? 1 : 0
  return (
    <PainelDeFiltros ativos={ativos} aoLimpar={() => aoMudar(SEM_FILTROS_MINHAS)} prefixo="minhas-cobrancas">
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
      </View>
    </PainelDeFiltros>
  )
}

function quantosAtivosGestao(filtros: FiltrosCobrancasGestao): number {
  return (
    (filtros.situacao ? 1 : 0) +
    (filtros.pessoaId ? 1 : 0) +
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
  const categorias = useCategoriasEntrada(true)
  // A API só devolve pessoas a quem pode ver a lista; vazia, o filtro não aparece.
  const pessoas = usePessoasEscolha('devedor')
  const [buscaDaPessoa, definirBuscaDaPessoa] = useState('')
  const [busca, definirBusca] = useBuscaDigitada(filtros.busca, (nova) =>
    aoMudar({ ...filtros, busca: nova }),
  )
  const ativos = quantosAtivosGestao(filtros)

  return (
    <>
      <CampoDeBusca
        rotulo={TEXTOS.buscarPorDescricao}
        valor={busca}
        aoMudar={definirBusca}
        testID="cobrancas-busca"
      />
      <PainelDeFiltros
        ativos={ativos}
        aoLimpar={() => {
          definirBusca('')
          definirBuscaDaPessoa('')
          aoMudar(SEM_FILTROS_GESTAO)
        }}
        podeLimpar={ativos > 0 || busca !== ''}
        prefixo="cobrancas"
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
          {SITUACOES_DA_COBRANCA.map((situacao) => (
            <ItemDeEscolha
              key={situacao}
              rotulo={textoDaSituacaoDaCobranca(situacao)}
              escolhido={filtros.situacao === situacao}
              aoEscolher={() => aoMudar({ ...filtros, situacao })}
            />
          ))}
          <EstadoDaLista consulta={pessoas} />
          {Boolean(pessoas.data?.length) && (
            <Grupo
              titulo={TEXTOS.filtroPessoa}
              todas={TEXTOS.filtroTodasAsPessoas}
              escolhido={filtros.pessoaId}
              opcoes={(pessoas.data ?? []).map((pessoa) => ({ valor: pessoa.id, rotulo: pessoa.nome }))}
              aoEscolher={(pessoaId) => aoMudar({ ...filtros, pessoaId })}
              prefixo="cobrancas-pessoa"
              busca={{
                valor: buscaDaPessoa,
                aoMudar: definirBuscaDaPessoa,
                testID: 'cobrancas-pessoa-busca',
              }}
            />
          )}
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
              testID: 'cobrancas-filtro-de',
            }}
            ate={{
              rotulo: TEXTOS.filtroAte,
              valor: filtros.ate,
              aoMudar: (ate) => aoMudar({ ...filtros, ate }),
              opcional: true,
              testID: 'cobrancas-filtro-ate',
            }}
          />
          <View style={estilos.linha}>
            <Texto>{TEXTOS.soInadimplentes}</Texto>
            <Interruptor
              rotulo={TEXTOS.soInadimplentes}
              ligado={filtros.inadimplentes}
              aoMudar={(inadimplentes) => aoMudar({ ...filtros, inadimplentes })}
              testID="cobrancas-so-inadimplentes"
            />
          </View>
        </View>
      </PainelDeFiltros>
    </>
  )
}

const estilos = StyleSheet.create({
  painel: { gap: 6 },
  linha: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
