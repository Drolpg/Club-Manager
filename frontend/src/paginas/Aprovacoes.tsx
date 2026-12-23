import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  aprovacoes,
  type DetalheDaSolicitacao,
  type ItemDaLista,
  type RegistroDoHistorico,
  type TipoDeSolicitacao,
  type Versao,
} from '../api/aprovacoes'
import { Alerta, Pagina, Selecao } from '../componentes'
import { financeiro, isConteudoGasto, type VisaoDoCaixa } from '../api/financeiro'
import { AcoesDaSolicitacao } from './AcoesDaSolicitacao'
import { CartoesDoCaixa, DetalhesConteudoGasto } from './apoioSaidas'
import { dataEHora, reais } from '../formatos'
import {
  DECISAO_DA_SOLICITACAO,
  SITUACAO_DA_SOLICITACAO,
  mensagemDoErro,
  rotuloDaAcaoNaSolicitacao,
} from '../mensagens'
import {
  BarraDeFiltros,
  Botao,
  CabecalhoDaTabela,
  Cartao,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  EstadoVazio,
  LinhaDaTabela,
  ListaDeDetalhes,
  SeloDeSituacao,
  Tabela,
  TabelaDados,
} from '../ui'

type TomDeSituacao = 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca'

function quando(texto: string): string {
  return dataEHora.format(new Date(texto))
}

function tomDaSituacao(situacao: string): TomDeSituacao {
  switch (situacao) {
    case 'APROVADA':
      return 'ok'
    case 'EM_ANALISE':
      return 'marca'
    case 'CONTESTADA':
      return 'aviso'
    case 'RECUSADA':
    case 'CANCELADA':
    case 'RETIRADA':
      return 'erro'
    default:
      return 'neutro'
  }
}

function LinkDaSolicitacao({ item }: { item: ItemDaLista }) {
  return <Link to={`/solicitacoes/${item.id}`}>{item.resumo}</Link>
}

interface Filtros {
  tipo: string
  situacao: string
  minhas: boolean
}

/** Todas as solicitações, da mais recente para a mais antiga, com filtros (CA-27). */
export function ListaDeSolicitacoes() {
  const [filtros, definirFiltros] = useState<Filtros>({ tipo: '', situacao: '', minhas: false })
  const [tipos, definirTipos] = useState<TipoDeSolicitacao[]>([])
  const [itens, definirItens] = useState<ItemDaLista[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregada, definirCarregada] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    aprovacoes
      .tipos()
      .then(definirTipos)
      .catch(() => undefined)
  }, [])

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
    }
  }, [filtros])

  async function carregarMais() {
    const ultima = itens.at(-1)
    if (!ultima) return
    try {
      const pagina = await aprovacoes.lista({ ...filtros, antes: ultima.id })
      definirItens((atuais) => [...atuais, ...pagina.itens])
      definirTemMais(pagina.tem_mais)
    } catch (falha) {
      definirErro(falha)
    }
  }

  const ativos = (filtros.tipo ? 1 : 0) + (filtros.situacao ? 1 : 0) + (filtros.minhas ? 1 : 0)

  return (
    <Pagina titulo="Solicitações">
      <BarraDeFiltros ativos={ativos}>
        <Selecao rotulo="Tipo" value={filtros.tipo} aoMudar={(tipo) => definirFiltros({ ...filtros, tipo })}>
          <option value="">Todos</option>
          {tipos.map((tipo) => (
            <option key={tipo.codigo} value={tipo.codigo}>
              {tipo.nome}
            </option>
          ))}
        </Selecao>
        <Selecao
          rotulo="Situação"
          value={filtros.situacao}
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
            checked={filtros.minhas}
            onChange={(evento) => definirFiltros({ ...filtros, minhas: evento.target.checked })}
          />
          Só as minhas
        </label>
      </BarraDeFiltros>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      {carregada && itens.length === 0 && <EstadoVazio>Nenhuma solicitação encontrada.</EstadoVazio>}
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
                    <SeloDeSituacao tom={tomDaSituacao(item.situacao)}>
                      {SITUACAO_DA_SOLICITACAO[item.situacao] ?? item.situacao}
                    </SeloDeSituacao>
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Valor" className="col-valor">
                    {reais(item.valor)}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Solicitante">{item.solicitante.nome}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Atualizada em" className="col-data">
                    {quando(item.atualizada_em)}
                  </CelulaDaTabela>
                </LinhaDaTabela>
              ))}
            </CorpoDaTabela>
          </TabelaDados>
        </Tabela>
      )}
      {temMais && (
        <div>
          <Botao type="button" onClick={() => void carregarMais()}>
            Carregar mais
          </Botao>
        </div>
      )}
    </Pagina>
  )
}

/** O que quem está logado pode decidir, da que espera há mais tempo (CA-26). */
export function FilaDePendencias() {
  const [itens, definirItens] = useState<ItemDaLista[] | null>(null)
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    aprovacoes.fila().then(definirItens).catch(definirErro)
  }, [])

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
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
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
                  <CelulaDaTabela rotulo="Solicitante">{item.solicitante.nome}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Valor" className="col-valor">
                    {reais(item.valor)}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Aguardando desde" className="col-data">
                    {quando(item.aguardando_desde)}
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
    <div role="group" aria-label="Decisão">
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

/** Todas as versões, as decisões, a indicação e o histórico de uma solicitação (CA-28). */
export function DetalheDeSolicitacao() {
  const { id = '' } = useParams()
  const [detalhe, definirDetalhe] = useState<DetalheDaSolicitacao | null>(null)
  const [historico, definirHistorico] = useState<RegistroDoHistorico[]>([])
  const [caixa, definirCaixa] = useState<VisaoDoCaixa | null>(null)
  const [erro, definirErro] = useState<unknown>(null)
  // Sobe depois de cada comando, para o detalhe e o histórico virem de novo da API.
  const [recarga, definirRecarga] = useState(0)
  // Quem espera a recarga terminar, com ou sem resposta.
  const aoRecarregar = useRef<(() => void) | null>(null)
  const recarregar = useCallback(
    () =>
      new Promise<void>((resolver) => {
        aoRecarregar.current = resolver
        definirRecarga((atual) => atual + 1)
      }),
    [],
  )

  useEffect(() => {
    let vivo = true
    Promise.all([aprovacoes.detalhe(id), aprovacoes.historico(id)])
      .then(([encontrado, registros]) => {
        if (!vivo) return
        definirErro(null)
        definirDetalhe(encontrado)
        definirHistorico(registros)
        if (encontrado.tipo === 'financeiro.gasto' && encontrado.situacao === 'EM_ANALISE') {
          void financeiro
            .caixa()
            .then((cx) => vivo && definirCaixa(cx))
            .catch(() => undefined)
        } else {
          definirCaixa(null)
        }
      })
      .catch((falha) => vivo && definirErro(falha))
      .finally(() => {
        if (!vivo) return
        aoRecarregar.current?.()
        aoRecarregar.current = null
      })
    return () => {
      vivo = false
    }
  }, [id, recarga])

  if (!detalhe) {
    return (
      <Pagina titulo="Solicitação">
        <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
        {!erro && <p>Carregando…</p>}
      </Pagina>
    )
  }

  const atual = detalhe.versoes.find((v) => v.numero === detalhe.numero_da_versao_atual)
  return (
    <Pagina
      titulo={atual?.resumo ?? 'Solicitação'}
      acoes={<Link to="/solicitacoes">Voltar às solicitações</Link>}
    >
      <Cartao>
        <p>{detalhe.tipo_nome}</p>
        <p>
          Situação:{' '}
          <SeloDeSituacao tom={tomDaSituacao(detalhe.situacao)}>
            {SITUACAO_DA_SOLICITACAO[detalhe.situacao] ?? detalhe.situacao}
          </SeloDeSituacao>
        </p>
        <p>Solicitante: {detalhe.solicitante.nome}</p>
        {detalhe.aprovador_indicado && (
          <p>Aprovador indicado: {detalhe.aprovador_indicado.nome}</p>
        )}
      </Cartao>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      {caixa && detalhe.tipo === 'financeiro.gasto' && detalhe.situacao === 'EM_ANALISE' && (
        <CartoesDoCaixa caixa={caixa} />
      )}
      <AcoesDaSolicitacao detalhe={detalhe} recarregar={recarregar} />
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
