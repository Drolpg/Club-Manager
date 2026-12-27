import { useContext, useEffect, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import {
  Campo,
  CampoDeBusca,
  CamposDoPeriodo,
  ItemDeEscolha,
  Opcoes,
  OpcoesEmPartes,
  PainelDeFiltros,
  RolarAteOsFiltros,
  Texto,
  useBuscaDigitada,
  useLetraGrande,
} from '@/ui'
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
          autoCapitalize="none"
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
      <OpcoesEmPartes
        key={busca?.valor}
        opcoes={filtradas}
        escolhida={(opcao) => escolhido === opcao.valor}
        desenhar={(opcao) => (
          <ItemDeEscolha
            key={opcao.valor}
            rotulo={opcao.rotulo}
            escolhido={escolhido === opcao.valor}
            aoEscolher={() => aoEscolher(opcao.valor)}
            testID={`${prefixo}-${opcao.valor}`}
          />
        )}
      />
      {busca && filtradas.length === 0 && busca.valor.trim().length > 0 && (
        <Texto variante="suave">{TEXTOS.nenhumaPessoaEncontrada}</Texto>
      )}
    </>
  )
}

// Categoria, setor e solicitante vêm da mesma consulta, pedida só quando o painel abre.
function Referencias({
  filtros,
  aoMudar,
  busca,
  aoBuscar,
}: {
  filtros: FiltrosSaidas
  aoMudar: (novos: FiltrosSaidas) => void
  busca: string
  aoBuscar: (texto: string) => void
}) {
  const referencias = useReferenciasDeGastos(true)
  return (
    <>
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
          valor: busca,
          aoMudar: aoBuscar,
          testID: 'saidas-solicitante-busca',
        }}
      />
    </>
  )
}

// O caixa e os botões da área (`children`) ficam acima da busca; enquanto se busca, saem do caminho, para o
// campo e o primeiro resultado caberem com o teclado aberto. Com a letra grande, a busca vem antes deles.
export function FiltrosDeSaidas({
  filtros,
  aoMudar,
  children,
}: {
  filtros: FiltrosSaidas
  aoMudar: (novos: FiltrosSaidas) => void
  children?: ReactNode
}) {
  const [buscaSolicitante, definirBuscaSolicitante] = useState('')
  const [busca, definirBusca] = useBuscaDigitada(filtros.busca, (nova) =>
    aoMudar({ ...filtros, busca: nova }),
  )
  const ativos = quantosAtivos(filtros)
  const letraGrande = useLetraGrande()
  const buscando = busca !== ''
  const rolar = useContext(RolarAteOsFiltros)
  // A lista encurta por cima: sem voltar ao alto, o campo em que se digita sairia da vista.
  useEffect(() => {
    if (buscando) rolar(0)
  }, [buscando, rolar])

  const campoDaBusca = (
    <CampoDeBusca
      rotulo={TEXTOS.buscarPorDescricao}
      valor={busca}
      aoMudar={definirBusca}
      testID="saidas-busca"
    />
  )

  return (
    <>
      {letraGrande && campoDaBusca}
      {!buscando && children}
      <Opcoes
        opcoes={FILAS_DA_SAIDA.map((fila) => ({ valor: fila, rotulo: TEXTOS.filasDaSaida[fila] ?? fila }))}
        escolhida={filtros.fila}
        aoEscolher={(fila) => aoMudar({ ...filtros, fila })}
        prefixo="saidas-fila"
      />
      {!letraGrande && campoDaBusca}
      <PainelDeFiltros
        ativos={ativos}
        aoLimpar={() => {
          definirBusca('')
          definirBuscaSolicitante('')
          aoMudar({ ...SEM_FILTROS_SAIDAS, fila: filtros.fila })
        }}
        podeLimpar={ativos > 0 || busca !== ''}
        prefixo="saidas"
      >
        <View style={estilos.painel}>
          <Grupo
            titulo={TEXTOS.filtroSituacao}
            todas={TEXTOS.filtroTodasAsSituacoes}
            escolhido={filtros.situacao}
            opcoes={SITUACOES_DA_SAIDA.map((valor) => ({ valor, rotulo: textoDaSituacaoDaSaida(valor) }))}
            aoEscolher={(situacao) => aoMudar({ ...filtros, situacao })}
            prefixo="saidas-situacao"
          />
          <Referencias
            filtros={filtros}
            aoMudar={aoMudar}
            busca={buscaSolicitante}
            aoBuscar={definirBuscaSolicitante}
          />
          <CamposDoPeriodo
            prontos={{ aoEscolher: (periodo) => aoMudar({ ...filtros, ...periodo }) }}
            de={{
              rotulo: TEXTOS.filtroDe,
              valor: filtros.de,
              aoMudar: (de) => aoMudar({ ...filtros, de }),
              opcional: true,
              testID: 'saidas-filtro-de',
            }}
            ate={{
              rotulo: TEXTOS.filtroAte,
              valor: filtros.ate,
              aoMudar: (ate) => aoMudar({ ...filtros, ate }),
              opcional: true,
              testID: 'saidas-filtro-ate',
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
