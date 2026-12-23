import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  financeiro,
  type Categoria,
  type EstadoDoLancamento,
  type FiltrosLancamentos,
  type Lancamento,
  type TipoDeLancamento,
} from '../api/financeiro'
import { Alerta, Campo, Pagina, Selecao } from '../componentes'
import { dataCurta, reais } from '../formatos'
import { ESTADO_DO_LANCAMENTO, TIPO_DE_LANCAMENTO, mensagemDoErro } from '../mensagens'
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

type TomDeSituacao = 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca'

function tomDoEstado(estado: string): TomDeSituacao {
  switch (estado) {
    case 'PAGA':
    case 'VALIDADA':
    case 'LIQUIDADA':
      return 'ok'
    case 'EM_VALIDACAO':
    case 'EM_CONFERENCIA':
    case 'AGUARDANDO_ENVIO':
    case 'AGUARDANDO_PRESTACAO':
      return 'marca'
    case 'ATRASADA':
    case 'QUESTIONADA':
      return 'aviso'
    case 'CANCELADA':
    case 'REJEITADA':
    case 'ESTORNADO':
    case 'ESTORNADA':
      return 'erro'
    default:
      return 'neutro'
  }
}

/** O valor com o sinal na frente do "R$": o estorno chega como "-100.00". */
function valorComSinal(valor: string): string {
  return valor.startsWith('-') ? `-${reais(valor.slice(1))}` : reais(valor)
}

const DETALHE: Record<TipoDeLancamento, string> = {
  COBRANCA: '/cobrancas',
  ENTRADA: '/entradas',
  SAIDA: '/saidas',
  ESTORNO: '',
}

/** Para onde o item leva: o detalhe que já existe; a devolução vai à saída, e o estorno ao original. */
function destino(item: Lancamento): string {
  if (item.tipo === 'ESTORNO' && item.original) return `${DETALHE[item.original.tipo]}/${item.original.id}`
  if (item.tipo === 'ENTRADA' && item.original?.tipo === 'SAIDA') return `/saidas/${item.original.id}`
  return `${DETALHE[item.tipo]}/${item.id}`
}

function filtrosDaUrl(parametros: URLSearchParams): FiltrosLancamentos {
  return { de: parametros.get('de') ?? undefined, ate: parametros.get('ate') ?? undefined }
}

/**
 * A lista de lançamentos da aba Financeiro (RF-104): cobranças, entradas, saídas e estornos, com filtros. A
 * API filtra, ordena e pagina; o site só mostra e leva ao detalhe que já existe.
 */
export function Lancamentos() {
  const [parametros] = useSearchParams()
  const [rascunho, definirRascunho] = useState<FiltrosLancamentos>(() => filtrosDaUrl(parametros))
  const [filtros, definirFiltros] = useState<FiltrosLancamentos>(() => filtrosDaUrl(parametros))
  const [categorias, definirCategorias] = useState<Categoria[]>([])
  const [itens, definirItens] = useState<Lancamento[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregada, definirCarregada] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    financeiro
      .categorias({ todas: true })
      .then(definirCategorias)
      .catch(() => definirCategorias([]))
  }, [])

  useEffect(() => {
    let vivo = true
    financeiro
      .lancamentos(filtros)
      .then((pagina) => {
        if (!vivo) return
        definirItens(pagina.itens)
        definirTemMais(pagina.tem_mais)
        definirErro(null)
      })
      .catch((falha) => vivo && definirErro(falha))
      .finally(() => vivo && definirCarregada(true))
    return () => {
      vivo = false
      // A lista na tela ainda é a anterior: o cursor dela não serve à consulta nova.
      definirTemMais(false)
    }
  }, [filtros])

  function filtrar(evento: FormEvent) {
    evento.preventDefault()
    definirFiltros({ ...rascunho })
  }

  const { carregando, carregarMais } = useCarregarMais(JSON.stringify(filtros))

  function carregarSeguinte() {
    const ultimo = itens[itens.length - 1]
    carregarMais(
      () => financeiro.lancamentos({ ...filtros, antes: `${ultimo.tipo}:${ultimo.id}` }),
      (pagina) => {
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
      },
      definirErro,
    )
  }

  const mudar = (campo: keyof FiltrosLancamentos) => (valor: string) =>
    definirRascunho((atual) => ({ ...atual, [campo]: valor || undefined }))

  const ativos = [
    filtros.de,
    filtros.ate,
    filtros.tipo,
    filtros.estado,
    filtros.categoria_id,
  ].filter(Boolean).length

  return (
    <Pagina titulo="Lançamentos">
      <BarraDeFiltros ativos={ativos} aoEnviar={filtrar}>
        <Campo rotulo="De" type="date" value={rascunho.de ?? ''} aoMudar={mudar('de')} />
        <Campo rotulo="Até" type="date" value={rascunho.ate ?? ''} aoMudar={mudar('ate')} />
        <Selecao rotulo="Tipo" value={rascunho.tipo ?? ''} aoMudar={mudar('tipo')}>
          <option value="">Todos</option>
          {(Object.keys(TIPO_DE_LANCAMENTO) as TipoDeLancamento[]).map((tipo) => (
            <option key={tipo} value={tipo}>
              {TIPO_DE_LANCAMENTO[tipo]}
            </option>
          ))}
        </Selecao>
        <Selecao rotulo="Estado" value={rascunho.estado ?? ''} aoMudar={mudar('estado')}>
          <option value="">Todos</option>
          {(Object.keys(ESTADO_DO_LANCAMENTO) as EstadoDoLancamento[]).map((estado) => (
            <option key={estado} value={estado}>
              {ESTADO_DO_LANCAMENTO[estado]}
            </option>
          ))}
        </Selecao>
        <Selecao rotulo="Categoria" value={rascunho.categoria_id ?? ''} aoMudar={mudar('categoria_id')}>
          <option value="">Todas</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.ativa ? c.nome : `${c.nome} (desativada)`}
            </option>
          ))}
        </Selecao>
        <Botao type="submit" variante="primario">
          Filtrar
        </Botao>
      </BarraDeFiltros>

      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>

      {carregada && !itens.length && !erro && <EstadoVazio>Nenhum lançamento com esses filtros.</EstadoVazio>}
      {itens.length > 0 && (
        <Tabela>
          <TabelaDados aria-label="Lançamentos">
            <CabecalhoDaTabela>
              <LinhaDaTabela>
                <ColunaDaTabela>Data</ColunaDaTabela>
                <ColunaDaTabela>Tipo</ColunaDaTabela>
                <ColunaDaTabela>Descrição</ColunaDaTabela>
                <ColunaDaTabela>Categoria</ColunaDaTabela>
                <ColunaDaTabela>Contraparte</ColunaDaTabela>
                <ColunaDaTabela className="col-valor">Valor</ColunaDaTabela>
                <ColunaDaTabela>Estado</ColunaDaTabela>
                <ColunaDaTabela>Realizado em</ColunaDaTabela>
              </LinhaDaTabela>
            </CabecalhoDaTabela>
            <CorpoDaTabela>
              {itens.map((item) => (
                <LinhaDaTabela key={`${item.tipo}-${item.id}`}>
                  <CelulaDaTabela rotulo="Data" className="col-data">
                    {dataCurta(item.data_referencia)}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Tipo">
                    {TIPO_DE_LANCAMENTO[item.tipo]}
                    {item.subtipo === 'DEVOLUCAO' && ' (devolução)'}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Descrição" principal>
                    <Link to={destino(item)}>{item.descricao}</Link>
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Categoria">{item.categoria.nome}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Contraparte">{item.contraparte}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Valor" className="col-valor">
                    <span>
                      {valorComSinal(item.valor)}
                      {item.valor_realizado !== null && (
                        <span className="col-valor-detalhe">
                          {` (realizado ${reais(item.valor_realizado)})`}
                        </span>
                      )}
                    </span>
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Estado">
                    <SeloDeSituacao tom={tomDoEstado(item.estado)}>
                      {ESTADO_DO_LANCAMENTO[item.estado]}
                    </SeloDeSituacao>
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Realizado em" className="col-data">
                    {dataCurta(item.realizado_em)}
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
