import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { eventos, type CategoriaDeEvento, type EventoDaLista, type FiltrosDoHistorico } from '../api/eventos'
import { Alerta, Campo, Pagina, Selecao } from '../componentes'
import { dataCurta } from '../formatos'
import { SITUACAO_DO_EVENTO, mensagemDoErro } from '../mensagens'
import {
  BarraDeFiltros,
  Botao,
  CabecalhoDaTabela,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  EstadoVazio,
  LinhaDaTabela,
  SeloDeSituacao,
  Tabela,
  TabelaDados,
} from '../ui'
import { useCarregarMais } from '../useCarregarMais'

function tomDoEvento(situacao: string): 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca' {
  switch (situacao) {
    case 'PUBLICADO':
    case 'REALIZADO':
      return 'ok'
    case 'EM_ANALISE':
      return 'marca'
    case 'RASCUNHO':
    case 'CONTESTADO':
      return 'aviso'
    case 'CANCELADO':
    case 'RECUSADO':
      return 'erro'
    default:
      return 'neutro'
  }
}

/** CA-26: todos os eventos, em qualquer situação, com filtros por situação, categoria e período. */
export function HistoricoDeEventos() {
  const [filtros, definirFiltros] = useState<FiltrosDoHistorico>({})
  const [itens, definirItens] = useState<EventoDaLista[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [categorias, definirCategorias] = useState<CategoriaDeEvento[]>([])
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    eventos
      .categorias()
      .then(definirCategorias)
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    let vivo = true
    eventos
      .historico(filtros)
      .then((pagina) => {
        if (!vivo) return
        definirItens(pagina.itens)
        definirTemMais(pagina.tem_mais)
      })
      .catch((e: unknown) => vivo && definirErro(e))
    return () => {
      vivo = false
      // A lista na tela ainda é a anterior: o cursor dela não serve à consulta nova.
      definirTemMais(false)
    }
  }, [filtros])

  const { carregando, carregarMais } = useCarregarMais(JSON.stringify(filtros))

  function carregarSeguinte() {
    const ultimo = itens.at(-1)
    if (!ultimo) return
    carregarMais(
      () => eventos.historico({ ...filtros, antes: ultimo.id }),
      (pagina) => {
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
      },
      definirErro,
    )
  }

  const ativos = [filtros.situacao, filtros.categoria_id, filtros.de, filtros.ate].filter(Boolean).length

  return (
    <Pagina titulo="Histórico de eventos">
      <BarraDeFiltros ativos={ativos}>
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
        <Selecao
          rotulo="Categoria"
          value={filtros.categoria_id ?? ''}
          aoMudar={(categoria_id) => definirFiltros({ ...filtros, categoria_id })}
        >
          <option value="">Todas</option>
          {categorias.map((categoria) => (
            <option key={categoria.id} value={categoria.id}>
              {categoria.nome}
            </option>
          ))}
        </Selecao>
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
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      {itens.length === 0 ? (
        <EstadoVazio>Nenhum evento encontrado.</EstadoVazio>
      ) : (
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
                    <SeloDeSituacao tom={tomDoEvento(item.situacao)}>
                      {SITUACAO_DO_EVENTO[item.situacao] ?? item.situacao}
                    </SeloDeSituacao>
                  </CelulaDaTabela>
                </LinhaDaTabela>
              ))}
            </CorpoDaTabela>
          </TabelaDados>
        </Tabela>
      )}
      {temMais && (
        <div>
          <Botao type="button" disabled={carregando} onClick={carregarSeguinte}>
            Carregar mais
          </Botao>
        </div>
      )}
    </Pagina>
  )
}
