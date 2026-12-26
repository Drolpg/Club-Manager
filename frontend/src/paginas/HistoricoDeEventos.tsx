import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { eventos, type EventoDaLista, type FiltrosDoHistorico } from '../api/eventos'
import { BuscaDaLista, ResultadoDaBusca } from '../CampoDeBusca'
import { Campo, FalhaComNovaTentativa, Pagina, Selecao, SelecaoDeFiltro } from '../componentes'
import { FalhaDasOpcoes } from '../FalhaDasOpcoes'
import { dataCurta } from '../formatos'
import { SITUACAO_DO_EVENTO, mensagemDosErros } from '../mensagens'
import { tomDaSituacao } from '../situacoes'
import {
  BarraDeFiltros,
  CabecalhoDaTabela,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  LinhaDaTabela,
  SeloDeSituacao,
  Tabela,
  TabelaDados,
} from '../ui'
import { MaisDaLista } from '../MaisDaLista'
import { useCarregarMais } from '../useCarregarMais'
import { useErroDaLista } from '../useErroDaLista'
import { lerFiltros, useFiltroDaUrl } from '../useFiltroDaUrl'
import { useLugarNaLista } from '../useLugarNaLista'
import { useOpcoes } from '../useOpcoes'

function filtrosDaUrl(parametros: URLSearchParams): FiltrosDoHistorico {
  const ler = lerFiltros(parametros)
  return {
    ...ler.codigo('situacao', SITUACAO_DO_EVENTO),
    ...ler.ids('categoria_id'),
    ...ler.dias('de', 'ate'),
    ...ler.busca(),
  }
}

const buscarCategorias = () => eventos.categorias()

/** Todos os eventos, em qualquer situação, com filtros por situação, categoria e período. */
export function HistoricoDeEventos() {
  const [filtros, definirFiltros] = useFiltroDaUrl(filtrosDaUrl)
  const [itens, definirItens] = useState<EventoDaLista[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregada, definirCarregada] = useState(false)
  const categorias = useOpcoes(buscarCategorias)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()

  useEffect(() => {
    let vivo = true
    eventos
      .historico(filtros)
      .then((pagina) => {
        if (!vivo) return
        definirItens(pagina.itens)
        definirTemMais(pagina.tem_mais)
        definirCarregada(true)
        definirErro(null)
      })
      .catch((e: unknown) => vivo && definirErro(e))
    return () => {
      vivo = false
      // A lista na tela ainda é a anterior: o cursor dela não serve à consulta nova.
      definirTemMais(false)
      definirCarregada(false)
    }
  }, [filtros, tentativa, definirErro])

  const { carregando, falha, carregarMais } = useCarregarMais(JSON.stringify(filtros))

  function carregarSeguinte() {
    const ultimo = itens.at(-1)
    if (!ultimo) return
    carregarMais(
      () => eventos.historico({ ...filtros, antes: ultimo.id }),
      (pagina) => {
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
        definirErro(null)
      },
    )
  }
  useLugarNaLista({ itens: itens.length, temMais, carregando, carregarSeguinte })

  const ativos = [
    filtros.busca,
    filtros.situacao,
    filtros.categoria_id,
    filtros.de,
    filtros.ate,
  ].filter(Boolean).length

  return (
    <Pagina titulo="Histórico de eventos">
      <BarraDeFiltros ativos={ativos}>
        <BuscaDaLista
          rotulo="Buscar por título ou local"
          valor={filtros.busca}
          aoBuscar={(busca) => definirFiltros({ ...filtros, busca })}
        />
        <Selecao
          rotulo="Situação"
          value={filtros.situacao ?? ''}
          aoMudar={(situacao) => definirFiltros({ ...filtros, situacao })}
        >
          <option value="">Todas</option>
          {Object.entries(SITUACAO_DO_EVENTO).map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </Selecao>
        <SelecaoDeFiltro
          rotulo="Categoria"
          opcoes={categorias.dados}
          valor={filtros.categoria_id}
          aoMudar={(categoria_id) => definirFiltros({ ...filtros, categoria_id })}
        />
        <Campo
          rotulo="De"
          type="date"
          value={filtros.de ?? ''}
          aoMudar={(de) => definirFiltros({ ...filtros, de })}
        />
        <Campo
          rotulo="Até"
          type="date"
          value={filtros.ate ?? ''}
          aoMudar={(ate) => definirFiltros({ ...filtros, ate })}
        />
      </BarraDeFiltros>
      <FalhaDasOpcoes opcoes={categorias} frase="Não foi possível carregar as categorias." />
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erro)}</FalhaComNovaTentativa>
      <ResultadoDaBusca
        busca={filtros.busca}
        quantos={itens.length}
        temMais={temMais}
        pronta={carregada}
        vazio="Nenhum evento encontrado."
        filtros={filtros}
        aoLimpar={() => definirFiltros({})}
        orientacao="Os eventos aparecem aqui depois de propostos."
      />
      {itens.length > 0 && (
        <Tabela>
          <TabelaDados aria-label="Histórico de eventos">
            <CabecalhoDaTabela>
              <LinhaDaTabela>
                <ColunaDaTabela>Evento</ColunaDaTabela>
                <ColunaDaTabela>Data</ColunaDaTabela>
                <ColunaDaTabela>Local</ColunaDaTabela>
                <ColunaDaTabela>Categoria</ColunaDaTabela>
                <ColunaDaTabela>Situação</ColunaDaTabela>
              </LinhaDaTabela>
            </CabecalhoDaTabela>
            <CorpoDaTabela>
              {itens.map((item) => (
                <LinhaDaTabela key={item.id}>
                  <CelulaDaTabela rotulo="Evento" principal>
                    <Link to={`/eventos/${item.id}`}>{item.titulo}</Link>
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Data" className="col-data">
                    {dataCurta(item.inicio.slice(0, 10))} {item.inicio.slice(11, 16)}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Local">{item.local}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Categoria">{item.categoria_nome}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Situação">
                    <SeloDeSituacao tom={tomDaSituacao(item.situacao)}>
                      {SITUACAO_DO_EVENTO[item.situacao] ?? item.situacao}
                    </SeloDeSituacao>
                  </CelulaDaTabela>
                </LinhaDaTabela>
              ))}
            </CorpoDaTabela>
          </TabelaDados>
        </Tabela>
      )}
      <MaisDaLista
        temMais={temMais}
        carregando={carregando}
        falha={falha}
        aoCarregar={carregarSeguinte}
      />
    </Pagina>
  )
}
