import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  financeiro,
  type EstornoItem,
  type FiltrosSaidas,
  type ReferenciasGastos,
  type SaidaItem,
  type VisaoDoCaixa,
} from '../api/financeiro'
import { Alerta, Campo, Pagina, Selecao } from '../componentes'
import { dataEHora, reais } from '../formatos'
import { ALVO_DO_ESTORNO, SITUACAO_DA_SAIDA, mensagemDoErro } from '../mensagens'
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
  SeloDeSituacao,
  Tabela,
  TabelaDados,
} from '../ui'
import { useCarregarMais } from '../useCarregarMais'
import { CartoesDoCaixa } from './apoioSaidas'

type FilaRapida = 'todas' | 'envio' | 'prestacao' | 'atrasadas'

const FILAS: FilaRapida[] = ['todas', 'envio', 'prestacao', 'atrasadas']

function filaDaUrl(valor: string | null): FilaRapida {
  return FILAS.find((f) => f === valor) ?? 'todas'
}

function tomDaSaida(situacao: string): 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca' {
  switch (situacao) {
    case 'LIQUIDADA':
      return 'ok'
    case 'AGUARDANDO_ENVIO':
    case 'AGUARDANDO_PRESTACAO':
    case 'EM_CONFERENCIA':
      return 'marca'
    case 'CANCELADA':
    case 'ESTORNADA':
      return 'erro'
    default:
      return 'neutro'
  }
}

/** Painel operacional de saídas financeiras, visão do caixa, filas e consulta de estornos (CA-30, CA-31). */
export function Saidas() {
  const [caixa, definirCaixa] = useState<VisaoDoCaixa | null>(null)
  const [refs, definirRefs] = useState<ReferenciasGastos | null>(null)
  const [filtros, definirFiltros] = useState<FiltrosSaidas>({})
  // O dashboard abre esta tela já na fila pedida (por exemplo, `?fila=prestacao`).
  const [parametros] = useSearchParams()
  const [fila, definirFila] = useState<FilaRapida>(() => filaDaUrl(parametros.get('fila')))
  const [itens, definirItens] = useState<SaidaItem[]>([])
  const [temMais, definirTemMais] = useState(false)

  const [alvoEstorno, definirAlvoEstorno] = useState('')
  const [estornos, definirEstornos] = useState<EstornoItem[]>([])
  const [temMaisEstornos, definirTemMaisEstornos] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    Promise.all([financeiro.caixa(), financeiro.referenciasGastos()])
      .then(([cx, rf]) => {
        definirCaixa(cx)
        definirRefs(rf)
      })
      .catch(definirErro)
  }, [])

  useEffect(() => {
    let vivo = true
    const consulta: FiltrosSaidas = {
      ...filtros,
      pendentes_envio: fila === 'envio' ? true : undefined,
      pendentes_prestacao: fila === 'prestacao' ? true : undefined,
      atrasadas: fila === 'atrasadas' ? true : undefined,
    }
    financeiro
      .saidas(consulta)
      .then((pag) => {
        if (!vivo) return
        definirItens(pag.itens)
        definirTemMais(pag.tem_mais)
      })
      .catch((falha) => vivo && definirErro(falha))
    return () => {
      vivo = false
      // A lista na tela ainda é a anterior: o cursor dela não serve à consulta nova.
      definirTemMais(false)
    }
  }, [filtros, fila])

  useEffect(() => {
    let vivo = true
    financeiro
      .estornos({ alvo_tipo: alvoEstorno || undefined })
      .then((pag) => {
        if (!vivo) return
        definirEstornos(pag.itens)
        definirTemMaisEstornos(pag.tem_mais)
      })
      .catch((falha) => vivo && definirErro(falha))
    return () => {
      vivo = false
      // A lista na tela ainda é a anterior: o cursor dela não serve à consulta nova.
      definirTemMaisEstornos(false)
    }
  }, [alvoEstorno])

  const maisSaidas = useCarregarMais(JSON.stringify([filtros, fila]))
  const maisEstornos = useCarregarMais(alvoEstorno)

  function carregarMaisSaidas() {
    const ultimo = itens.at(-1)
    if (!ultimo) return
    maisSaidas.carregarMais(
      () =>
        financeiro.saidas({
          ...filtros,
          pendentes_envio: fila === 'envio' ? true : undefined,
          pendentes_prestacao: fila === 'prestacao' ? true : undefined,
          atrasadas: fila === 'atrasadas' ? true : undefined,
          antes: ultimo.id,
        }),
      (pag) => {
        definirItens((atuais) => [...atuais, ...pag.itens])
        definirTemMais(pag.tem_mais)
      },
      definirErro,
    )
  }

  function carregarMaisEstornos() {
    const ultimo = estornos.at(-1)
    if (!ultimo) return
    maisEstornos.carregarMais(
      () => financeiro.estornos({ alvo_tipo: alvoEstorno || undefined, antes: ultimo.id }),
      (pag) => {
        definirEstornos((atuais) => [...atuais, ...pag.itens])
        definirTemMaisEstornos(pag.tem_mais)
      },
      definirErro,
    )
  }

  const ativos = [
    filtros.situacao,
    filtros.categoria_id,
    filtros.setor_id,
    filtros.solicitante_id,
    filtros.de,
    filtros.ate,
  ].filter(Boolean).length

  return (
    <Pagina titulo="Saídas e gastos" acoes={<Link to="/gastos/novo">Pedir gasto</Link>}>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      {caixa && <CartoesDoCaixa caixa={caixa} />}

      <div role="group" aria-label="Filas operacionais" className="grupo-opcoes">
        <Botao
          type="button"
          tamanho="pequeno"
          variante={fila === 'todas' ? 'primario' : 'secundario'}
          onClick={() => definirFila('todas')}
        >
          Todas
        </Botao>
        <Botao
          type="button"
          tamanho="pequeno"
          variante={fila === 'envio' ? 'primario' : 'secundario'}
          onClick={() => definirFila('envio')}
        >
          Aguardando envio
        </Botao>
        <Botao
          type="button"
          tamanho="pequeno"
          variante={fila === 'prestacao' ? 'primario' : 'secundario'}
          onClick={() => definirFila('prestacao')}
        >
          Prestações pendentes
        </Botao>
        <Botao
          type="button"
          tamanho="pequeno"
          variante={fila === 'atrasadas' ? 'primario' : 'secundario'}
          onClick={() => definirFila('atrasadas')}
        >
          Em atraso
        </Botao>
      </div>

      <BarraDeFiltros rotulo="Filtrar saídas" ativos={ativos}>
        <Selecao
          rotulo="Situação"
          value={filtros.situacao ?? ''}
          aoMudar={(situacao) => definirFiltros({ ...filtros, situacao: situacao || undefined })}
        >
          <option value="">Todas</option>
          {Object.entries(SITUACAO_DA_SAIDA).map(([codigo, rotulo]) => (
            <option key={codigo} value={codigo}>
              {rotulo}
            </option>
          ))}
        </Selecao>
        <Selecao
          rotulo="Categoria"
          value={filtros.categoria_id ?? ''}
          aoMudar={(categoria_id) => definirFiltros({ ...filtros, categoria_id: categoria_id || undefined })}
        >
          <option value="">Todas</option>
          {(refs?.categorias_saida ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Selecao>
        <Selecao
          rotulo="Setor"
          value={filtros.setor_id ?? ''}
          aoMudar={(setor_id) => definirFiltros({ ...filtros, setor_id: setor_id || undefined })}
        >
          <option value="">Todos</option>
          {(refs?.setores ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
        </Selecao>
        <Selecao
          rotulo="Solicitante"
          value={filtros.solicitante_id ?? ''}
          aoMudar={(solicitante_id) =>
            definirFiltros({ ...filtros, solicitante_id: solicitante_id || undefined })
          }
        >
          <option value="">Todos</option>
          {(refs?.diretores_ativos ?? []).map((d) => (
            <option key={d.id} value={d.id}>
              {d.nome}
            </option>
          ))}
        </Selecao>
        <Campo
          rotulo="De"
          type="date"
          value={filtros.de ?? ''}
          aoMudar={(de) => definirFiltros({ ...filtros, de: de || undefined })}
        />
        <Campo
          rotulo="Até"
          type="date"
          value={filtros.ate ?? ''}
          aoMudar={(ate) => definirFiltros({ ...filtros, ate: ate || undefined })}
        />
      </BarraDeFiltros>

      {itens.length === 0 ? (
        <EstadoVazio>Nenhuma saída encontrada.</EstadoVazio>
      ) : (
        <Tabela>
          <TabelaDados aria-label="Saídas e gastos">
            <CabecalhoDaTabela>
              <LinhaDaTabela>
                <ColunaDaTabela>Descrição</ColunaDaTabela>
                <ColunaDaTabela>Situação</ColunaDaTabela>
                <ColunaDaTabela>Solicitante</ColunaDaTabela>
                <ColunaDaTabela>Categoria</ColunaDaTabela>
                <ColunaDaTabela className="col-valor">Aprovado</ColunaDaTabela>
                <ColunaDaTabela className="col-valor">Enviado</ColunaDaTabela>
              </LinhaDaTabela>
            </CabecalhoDaTabela>
            <CorpoDaTabela>
              {itens.map((item) => (
                <LinhaDaTabela key={item.id}>
                  <CelulaDaTabela rotulo="Descrição" principal>
                    <Link to={`/saidas/${item.id}`}>{item.descricao}</Link>
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Situação">
                    <div className="grupo-opcoes">
                      <SeloDeSituacao tom={tomDaSaida(item.situacao)}>
                        {SITUACAO_DA_SAIDA[item.situacao] ?? item.situacao}
                      </SeloDeSituacao>
                      {item.em_atraso && <SeloDeSituacao tom="aviso">(Em atraso)</SeloDeSituacao>}
                    </div>
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Solicitante">{item.solicitante.nome}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Categoria">
                    {item.categoria_nome} ({item.setor_nome})
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Aprovado" className="col-valor">
                    {reais(item.valor_aprovado_total)}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Enviado" className="col-valor">
                    {reais(item.total_enviado)}
                  </CelulaDaTabela>
                </LinhaDaTabela>
              ))}
            </CorpoDaTabela>
          </TabelaDados>
        </Tabela>
      )}

      {temMais && (
        <div>
          <Botao type="button" disabled={maisSaidas.carregando} onClick={carregarMaisSaidas}>
            Carregar mais
          </Botao>
        </div>
      )}

      <Cartao aria-label="Estornos registrados" titulo="Estornos registrados">
        <Selecao rotulo="Alvo do estorno" value={alvoEstorno} aoMudar={definirAlvoEstorno}>
          <option value="">Todos</option>
          {Object.entries(ALVO_DO_ESTORNO).map(([codigo, rotulo]) => (
            <option key={codigo} value={codigo}>
              {rotulo}
            </option>
          ))}
        </Selecao>
        {estornos.length === 0 ? (
          <EstadoVazio>Nenhum estorno registrado.</EstadoVazio>
        ) : (
          <ul className="lista-limpa">
            {estornos.map((est) => (
              <li key={est.id} className="lista-item-linha">
                <span>
                  {ALVO_DO_ESTORNO[est.alvo_tipo] ?? est.alvo_tipo} — {reais(est.valor)} —{' '}
                  {est.motivo_texto}: {est.justificativa}
                </span>
                <span className="lista-item-meta">
                  {est.registrado_por.nome} em {dataEHora.format(new Date(est.registrado_em))}
                </span>
              </li>
            ))}
          </ul>
        )}
        {temMaisEstornos && (
          <div>
            <Botao type="button" disabled={maisEstornos.carregando} onClick={carregarMaisEstornos}>
              Carregar mais estornos
            </Botao>
          </div>
        )}
      </Cartao>
    </Pagina>
  )
}
