import { Fragment, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  aprovacoes,
  type ItemDaLista,
  type RegistroDoHistorico,
  type Versao,
} from '../api/aprovacoes'
import { BuscaDaLista, ResultadoDaBusca } from '../CampoDeBusca'
import { Alerta, FalhaComNovaTentativa, Pagina, Selecao } from '../componentes'
import { isConteudoDeEvento } from '../api/eventos'
import { financeiro, isConteudoGasto, type VisaoDoCaixa } from '../api/financeiro'
import { useDetalhe } from '../useDetalhe'
import { AcoesDaSolicitacao } from './AcoesDaSolicitacao'
import { ConteudoDoEvento } from './ConteudoDoEvento'
import { EventoContestado } from './EventoContestado'
import { CartoesDoCaixa, DetalhesConteudoGasto } from './apoioSaidas'
import { FalhaDasOpcoes } from '../FalhaDasOpcoes'
import { dataEHora, reais } from '../formatos'
import {
  DECISAO_DA_SOLICITACAO,
  SITUACAO_DA_SOLICITACAO,
  mensagemDoErro,
  mensagemDosErros,
  rotuloDaAcaoNaSolicitacao,
} from '../mensagens'
import { tomDaSituacao } from '../situacoes'
import {
  BarraDeFiltros,
  CabecalhoDaTabela,
  Cartao,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  Destaque,
  EstadoVazio,
  LinhaDaTabela,
  ListaDeDetalhes,
  Medida,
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

function quando(texto: string): string {
  return dataEHora.format(new Date(texto))
}

function LinkDaSolicitacao({ item }: { item: ItemDaLista }) {
  return <Link to={`/solicitacoes/${item.id}`}>{item.resumo}</Link>
}

/** Quem pediu e, quando a API manda, o setor do pedido. */
function solicitanteESetor({ solicitante, setor_nome: setor }: ItemDaLista): string {
  return setor ? `${solicitante.nome} · ${setor}` : solicitante.nome
}

/** O selo diz em texto o que a cor mostra. */
function SeloDeParada() {
  return <SeloDeSituacao tom="aviso">Parada</SeloDeSituacao>
}

interface Filtros {
  tipo?: string
  situacao?: string
  minhas?: boolean
  busca?: string
}

// Os tipos vêm da API: o que ela não conhece sai do filtro quando a lista deles chega.
function filtrosDaUrl(parametros: URLSearchParams): Filtros {
  const ler = lerFiltros(parametros)
  return {
    ...ler.texto('tipo', 80),
    ...ler.codigo('situacao', SITUACAO_DA_SOLICITACAO),
    ...ler.marcados('minhas'),
    ...ler.busca(),
  }
}

/** Todas as solicitações, da mais recente para a mais antiga, com filtros. */
export function ListaDeSolicitacoes() {
  const [filtros, definirFiltros] = useFiltroDaUrl(filtrosDaUrl)
  const osTipos = useOpcoes(aprovacoes.tipos)
  const tipos = osTipos.dados ?? []
  const [itens, definirItens] = useState<ItemDaLista[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregada, definirCarregada] = useState(false)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()

  const tipoDesconhecido =
    !!filtros.tipo && tipos.length > 0 && !tipos.some((tipo) => tipo.codigo === filtros.tipo)
  useEffect(() => {
    if (tipoDesconhecido) definirFiltros({ ...filtros, tipo: undefined })
  }, [tipoDesconhecido, filtros, definirFiltros])

  useEffect(() => {
    let vivo = true
    aprovacoes
      .lista(filtros)
      .then((pagina) => {
        if (!vivo) return
        definirItens(pagina.itens)
        definirTemMais(pagina.tem_mais)
        definirErro(null)
        definirCarregada(true)
      })
      .catch((falha) => vivo && definirErro(falha))
    return () => {
      vivo = false
      // A lista na tela ainda é a anterior: o cursor dela não serve à consulta nova.
      definirTemMais(false)
      definirCarregada(false)
    }
  }, [filtros, tentativa, definirErro])

  const { carregando, falha, carregarMais } = useCarregarMais(JSON.stringify(filtros))

  function carregarSeguinte() {
    const ultima = itens.at(-1)
    if (!ultima) return
    carregarMais(
      () => aprovacoes.lista({ ...filtros, antes: ultima.id }),
      (pagina) => {
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
      },
    )
  }
  useLugarNaLista({ itens: itens.length, temMais, carregando, carregarSeguinte })

  const ativos = [filtros.busca, filtros.tipo, filtros.situacao, filtros.minhas].filter(Boolean).length

  return (
    <Pagina titulo="Solicitações">
      <BarraDeFiltros ativos={ativos}>
        <BuscaDaLista
          rotulo="Buscar por resumo"
          valor={filtros.busca}
          aoBuscar={(busca) => definirFiltros({ ...filtros, busca })}
        />
        <Selecao
          rotulo="Tipo"
          value={filtros.tipo ?? ''}
          aoMudar={(tipo) => definirFiltros({ ...filtros, tipo })}
        >
          <option value="">Todos</option>
          {tipos.map((tipo) => (
            <option key={tipo.codigo} value={tipo.codigo}>
              {tipo.nome}
            </option>
          ))}
        </Selecao>
        <Selecao
          rotulo="Situação"
          value={filtros.situacao ?? ''}
          aoMudar={(situacao) => definirFiltros({ ...filtros, situacao })}
        >
          <option value="">Todas</option>
          {Object.entries(SITUACAO_DA_SOLICITACAO).map(([codigo, nome]) => (
            <option key={codigo} value={codigo}>
              {nome}
            </option>
          ))}
        </Selecao>
        <label className="opcao">
          <input
            type="checkbox"
            checked={!!filtros.minhas}
            onChange={(evento) => definirFiltros({ ...filtros, minhas: evento.target.checked })}
          />
          Só as minhas
        </label>
      </BarraDeFiltros>
      <FalhaDasOpcoes opcoes={osTipos} frase="Não foi possível carregar os tipos de solicitação." />
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erro)}</FalhaComNovaTentativa>
      <ResultadoDaBusca
        busca={filtros.busca}
        quantos={itens.length}
        temMais={temMais}
        pronta={carregada}
        vazio="Nenhuma solicitação encontrada."
        filtros={filtros}
        aoLimpar={() => definirFiltros({})}
        orientacao="Os pedidos de gasto e os eventos propostos aparecem aqui."
      />
      {itens.length > 0 && (
        <Tabela>
          <TabelaDados aria-label="Solicitações">
            <CabecalhoDaTabela>
              <LinhaDaTabela>
                <ColunaDaTabela>Solicitação</ColunaDaTabela>
                <ColunaDaTabela>Tipo</ColunaDaTabela>
                <ColunaDaTabela>Situação</ColunaDaTabela>
                <ColunaDaTabela className="col-valor">Valor</ColunaDaTabela>
                <ColunaDaTabela>Solicitante</ColunaDaTabela>
                <ColunaDaTabela>Atualizada em</ColunaDaTabela>
              </LinhaDaTabela>
            </CabecalhoDaTabela>
            <CorpoDaTabela>
              {itens.map((item) => (
                <LinhaDaTabela key={item.id}>
                  <CelulaDaTabela rotulo="Solicitação" principal>
                    <LinkDaSolicitacao item={item} />
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Tipo">{item.tipo_nome}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Situação">
                    <div className="grupo-opcoes">
                      <SeloDeSituacao tom={tomDaSituacao(item.situacao)}>
                        {SITUACAO_DA_SOLICITACAO[item.situacao] ?? item.situacao}
                      </SeloDeSituacao>
                      {item.parada && <SeloDeParada />}
                    </div>
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Valor" className="col-valor">
                    {reais(item.valor)}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Solicitante">{solicitanteESetor(item)}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Atualizada em" className="col-data">
                    {quando(item.atualizada_em)}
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

/** O que quem está logado pode decidir, da que espera há mais tempo. */
export function FilaDePendencias() {
  const [itens, definirItens] = useState<ItemDaLista[] | null>(null)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()

  useEffect(() => {
    aprovacoes.fila().then(definirItens).catch(definirErro)
  }, [tentativa, definirErro])

  return (
    <Pagina
      titulo="Fila de pendências"
      subtitulo="Solicitações aguardando sua decisão, da mais antiga para a mais recente."
      acoes={
        itens !== null ? (
          <SeloDeSituacao tom={itens.length > 0 ? 'aviso' : 'neutro'}>
            {itens.length} em análise
          </SeloDeSituacao>
        ) : undefined
      }
    >
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erro)}</FalhaComNovaTentativa>
      {itens?.length === 0 && <EstadoVazio>Nada para decidir agora.</EstadoVazio>}
      {itens && itens.length > 0 && (
        <Tabela>
          <TabelaDados aria-label="Fila de pendências">
            <CabecalhoDaTabela>
              <LinhaDaTabela>
                <ColunaDaTabela>Solicitação</ColunaDaTabela>
                <ColunaDaTabela>Tipo</ColunaDaTabela>
                <ColunaDaTabela>Solicitante</ColunaDaTabela>
                <ColunaDaTabela className="col-valor">Valor</ColunaDaTabela>
                <ColunaDaTabela>Aguardando desde</ColunaDaTabela>
              </LinhaDaTabela>
            </CabecalhoDaTabela>
            <CorpoDaTabela>
              {itens.map((item) => (
                <LinhaDaTabela key={item.id}>
                  <CelulaDaTabela rotulo="Solicitação" principal>
                    <LinkDaSolicitacao item={item} />
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Tipo">{item.tipo_nome}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Solicitante">{solicitanteESetor(item)}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Valor" className="col-valor">
                    {reais(item.valor)}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Aguardando desde" className="col-data">
                    <div className="grupo-opcoes">
                      {quando(item.aguardando_desde)}
                      {item.parada && <SeloDeParada />}
                    </div>
                  </CelulaDaTabela>
                </LinhaDaTabela>
              ))}
            </CorpoDaTabela>
          </TabelaDados>
        </Tabela>
      )}
    </Pagina>
  )
}

/**
 * O conteúdo de uma versão, de forma genérica: chave e valor, listas e objetos aninhados. Sempre como
 * texto, nunca como HTML. O M7 e o M8 acrescentam a apresentação própria dos tipos deles.
 */
function Conteudo({ valor }: { valor: unknown }) {
  if (valor === null || valor === undefined || valor === '') return <>—</>
  if (Array.isArray(valor)) {
    return (
      <ol>
        {valor.map((parte, posicao) => (
          // A lista vem pronta da API e não muda de ordem: a posição identifica cada parte.
          // oxlint-disable-next-line react/no-array-index-key
          <li key={posicao}>
            <Conteudo valor={parte} />
          </li>
        ))}
      </ol>
    )
  }
  if (typeof valor === 'object') {
    return (
      <dl>
        {Object.entries(valor).map(([chave, parte]) => (
          <Fragment key={chave}>
            <dt>{chave}</dt>
            <dd>
              <Conteudo valor={parte} />
            </dd>
          </Fragment>
        ))}
      </dl>
    )
  }
  return <>{String(valor)}</>
}

function DecisaoDaVersao({ versao }: { versao: Versao }) {
  const decisao = versao.decisao
  if (!decisao) return <p>Sem decisão ainda.</p>
  const tipo = DECISAO_DA_SOLICITACAO[decisao.tipo] ?? decisao.tipo
  return (
    <div role="group" aria-label="Decisão" className="decisao">
      <p>
        {tipo} por {decisao.aprovador.nome} em {quando(decisao.criada_em)}
        {decisao.aprovacao_propria && ' (aprovação própria)'}
      </p>
      <p>Motivo: {decisao.motivo_texto}</p>
      {decisao.texto && <p>{decisao.texto}</p>}
      {decisao.mensagem && <p>Mensagem: {decisao.mensagem}</p>}
      {decisao.teto_sugerido !== null && <p>Teto sugerido: {reais(decisao.teto_sugerido)}</p>}
    </div>
  )
}

function VersaoDaSolicitacao({
  versao,
  temValor,
  tipo,
}: {
  versao: Versao
  temValor: boolean
  tipo: string
}) {
  return (
    <Cartao aria-label={`Versão ${versao.numero}`} titulo={`Versão ${versao.numero}: ${versao.resumo}`}>
      <ListaDeDetalhes
        itens={[
          { rotulo: 'Valor', valor: reais(versao.valor), oculto: !temValor },
          { rotulo: 'Autor', valor: versao.autor.nome },
          { rotulo: 'Criada em', valor: quando(versao.criada_em) },
          {
            rotulo: 'Justificativa',
            valor: versao.justificativa,
            oculto: !versao.justificativa,
          },
        ]}
      />
      <h4>Conteúdo</h4>
      {tipo === 'financeiro.gasto' && isConteudoGasto(versao.conteudo) ? (
        <DetalhesConteudoGasto conteudo={versao.conteudo} />
      ) : tipo === 'eventos.evento' && isConteudoDeEvento(versao.conteudo) ? (
        <ConteudoDoEvento conteudo={versao.conteudo} />
      ) : (
        <Conteudo valor={versao.conteudo} />
      )}
      <DecisaoDaVersao versao={versao} />
    </Cartao>
  )
}

function Historico({ registros }: { registros: RegistroDoHistorico[] }) {
  return (
    <Cartao aria-label="Histórico" titulo="Histórico">
      <ul className="lista-limpa">
        {registros.map((registro) => (
          <li key={`${registro.acao}-${registro.criado_em}`} className="lista-item-linha">
            <span>
              {rotuloDaAcaoNaSolicitacao(registro.acao)} — {registro.ator?.nome ?? 'Sistema'}
              {registro.justificativa && `: ${registro.justificativa}`}
            </span>
            <span className="lista-item-meta">{quando(registro.criado_em)}</span>
          </li>
        ))}
      </ul>
    </Cartao>
  )
}

const buscarSolicitacao = async (id: string) => {
  const [detalhe, historico] = await Promise.all([aprovacoes.detalhe(id), aprovacoes.historico(id)])
  return { detalhe, historico }
}

/** Todas as versões, as decisões, a indicação e o histórico de uma solicitação. */
export function DetalheDeSolicitacao() {
  const { id = '' } = useParams()
  const { dados, erro, recarregar } = useDetalhe(id, buscarSolicitacao)
  const [caixa, definirCaixa] = useState<VisaoDoCaixa | null>(null)
  const [caixaFalhou, definirCaixaFalhou] = useState(false)

  // `dados` muda a cada recarga: o caixa vem de novo com ela.
  useEffect(() => {
    if (dados?.detalhe.tipo !== 'financeiro.gasto' || dados.detalhe.situacao !== 'EM_ANALISE') return
    let vivo = true
    financeiro
      .caixa()
      .then((atual) => {
        if (!vivo) return
        definirCaixa(atual)
        definirCaixaFalhou(false)
      })
      .catch(() => vivo && definirCaixaFalhou(true))
    return () => {
      vivo = false
    }
  }, [dados])

  if (!dados) {
    return (
      <Pagina titulo="Solicitação" voltar={{ para: '/solicitacoes', texto: 'Voltar às solicitações' }}>
        <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
        {!erro && <p>Carregando…</p>}
      </Pagina>
    )
  }

  const { detalhe, historico } = dados
  const atual = detalhe.versoes.find((v) => v.numero === detalhe.numero_da_versao_atual)
  return (
    <Pagina
      titulo={atual?.resumo ?? 'Solicitação'}
      voltar={{ para: '/solicitacoes', texto: 'Voltar às solicitações' }}
    >
      <Destaque
        rotulo={detalhe.tipo_nome}
        valor={detalhe.tem_valor && atual ? reais(atual.valor) : undefined}
        selos={
          <SeloDeSituacao tom={tomDaSituacao(detalhe.situacao)}>
            {SITUACAO_DA_SOLICITACAO[detalhe.situacao] ?? detalhe.situacao}
          </SeloDeSituacao>
        }
      >
        <dl className="ds-destaque-medidas">
          <Medida rotulo="Solicitante" valor={detalhe.solicitante.nome} />
          {detalhe.aprovador_indicado && (
            <Medida rotulo="Aprovador indicado" valor={detalhe.aprovador_indicado.nome} />
          )}
        </dl>
      </Destaque>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      {detalhe.tipo === 'financeiro.gasto' && detalhe.situacao === 'EM_ANALISE' && (
        <>
          {caixa && <CartoesDoCaixa caixa={caixa} />}
          <Alerta variante="aviso">
            {caixaFalhou ? 'Não foi possível carregar a visão do caixa.' : null}
          </Alerta>
        </>
      )}
      {detalhe.tipo === 'eventos.evento' &&
        detalhe.situacao === 'CONTESTADA' &&
        isConteudoDeEvento(atual?.conteudo) && <EventoContestado eventoId={atual.conteudo.evento_id} />}
      <AcoesDaSolicitacao detalhe={detalhe} buscarDetalhe={recarregar} />
      <h2>Versões</h2>
      {[...detalhe.versoes].reverse().map((versao) => (
        <VersaoDaSolicitacao
          key={versao.numero}
          versao={versao}
          temValor={detalhe.tem_valor}
          tipo={detalhe.tipo}
        />
      ))}
      <Historico registros={historico} />
    </Pagina>
  )
}
