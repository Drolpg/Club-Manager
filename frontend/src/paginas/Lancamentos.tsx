import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import {
  financeiro,
  type EstadoDoLancamento,
  type FiltrosLancamentos,
  type Lancamento,
  type TipoDeLancamento,
} from '../api/financeiro'
import { BuscaDaLista, ResultadoDaBusca } from '../CampoDeBusca'
import { CamposDePeriodo } from '../CampoDeData'
import { FalhaComNovaTentativa, Pagina, Selecao, SelecaoDeFiltro } from '../componentes'
import { FalhaDasOpcoes } from '../FalhaDasOpcoes'
import { dataCurta, reais } from '../formatos'
import { useSessao } from '../sessao'
import { ESTADO_DO_LANCAMENTO, TIPO_DE_LANCAMENTO, mensagemDosErros } from '../mensagens'
import { tomDaSituacao } from '../situacoes'
import {
  BarraDeFiltros,
  Botao,
  CabecalhoDaTabela,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  LinhaDaTabela,
  Opcoes,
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

const DETALHE: Record<TipoDeLancamento, string> = {
  COBRANCA: '/cobrancas',
  ENTRADA: '/entradas',
  SAIDA: '/saidas',
  ESTORNO: '',
}

const OPCOES_DE_TIPO: { valor: TipoDeLancamento | ''; rotulo: string }[] = [
  { valor: '', rotulo: 'Todos' },
  { valor: 'COBRANCA', rotulo: 'Cobranças' },
  { valor: 'ENTRADA', rotulo: 'Entradas' },
  { valor: 'SAIDA', rotulo: 'Saídas' },
  { valor: 'ESTORNO', rotulo: 'Estornos' },
]

/** Para onde o item leva: o detalhe que já existe; a devolução vai à saída, e o estorno ao original. */
function destino(item: Lancamento): string {
  if (item.tipo === 'ESTORNO' && item.original) return `${DETALHE[item.original.tipo]}/${item.original.id}`
  if (item.tipo === 'ENTRADA' && item.original?.tipo === 'SAIDA') return `/saidas/${item.original.id}`
  return `${DETALHE[item.tipo]}/${item.id}`
}

function filtrosDaUrl(parametros: URLSearchParams): FiltrosLancamentos {
  const ler = lerFiltros(parametros)
  return {
    ...ler.dias('de', 'ate'),
    ...ler.codigo<'tipo', TipoDeLancamento>('tipo', TIPO_DE_LANCAMENTO as Record<TipoDeLancamento, string>),
    ...ler.codigo<'estado', EstadoDoLancamento>(
      'estado',
      ESTADO_DO_LANCAMENTO as Record<EstadoDoLancamento, string>,
    ),
    ...ler.ids('categoria_id'),
    ...ler.busca(),
  }
}

/**
 * A lista de lançamentos da aba Financeiro (RF-104): cobranças, entradas, saídas e estornos, com filtros. A
 * API filtra, ordena e pagina; o site só mostra e leva ao detalhe que já existe.
 */
export function Lancamentos() {
  const { usuario } = useSessao()
  const [filtros, definirFiltros] = useFiltroDaUrl(filtrosDaUrl)
  // O que está nos campos e ainda espera o "Filtrar". Recomeça quando o filtro muda por fora, como pelo menu.
  const [rascunho, definirRascunho] = useState(filtros)
  const [partida, definirPartida] = useState(filtros)
  if (partida !== filtros) {
    definirPartida(filtros)
    definirRascunho(filtros)
  }
  const [itens, definirItens] = useState<Lancamento[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregada, definirCarregada] = useState(false)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()

  // As desativadas são só do admin: a API recusa o pedido de quem não é.
  const ehAdmin = !!usuario?.admin
  const categorias = useOpcoes(
    useCallback(() => financeiro.categorias(ehAdmin ? { todas: true } : {}), [ehAdmin]),
  )

  useEffect(() => {
    let vivo = true
    financeiro
      .lancamentos(filtros)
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

  function filtrar(evento: FormEvent) {
    evento.preventDefault()
    definirFiltros({ ...rascunho })
  }

  const { carregando, falha, carregarMais } = useCarregarMais(JSON.stringify(filtros))

  function carregarSeguinte() {
    const ultimo = itens[itens.length - 1]
    carregarMais(
      () => financeiro.lancamentos({ ...filtros, antes: `${ultimo.tipo}:${ultimo.id}` }),
      (pagina) => {
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
      },
    )
  }
  useLugarNaLista({ itens: itens.length, temMais, carregando, carregarSeguinte })

  const mudar = (campo: keyof FiltrosLancamentos) => (valor?: string) =>
    definirRascunho((atual) => ({ ...atual, [campo]: valor || undefined }))

  // O tipo e a busca valem na hora; o que está digitado nos outros filtros continua esperando o "Filtrar".
  function aplicarJa(mudanca: Pick<FiltrosLancamentos, 'tipo' | 'busca'>) {
    const novos = { ...filtros, ...mudanca }
    definirPartida(novos)
    definirFiltros(novos)
    definirRascunho((atual) => ({ ...atual, ...mudanca }))
  }

  const ativos = [
    filtros.busca,
    filtros.de,
    filtros.ate,
    filtros.estado,
    filtros.categoria_id,
  ].filter(Boolean).length

  const temFiltro = Object.values(filtros).some(Boolean)

  return (
    <Pagina
      titulo="Lançamentos"
      acoes={
        <Opcoes
          rotulo="Tipo de lançamento"
          opcoes={OPCOES_DE_TIPO}
          valor={filtros.tipo ?? ''}
          aoEscolher={(tipo) => aplicarJa({ tipo: tipo || undefined })}
        />
      }
    >
      <BarraDeFiltros ativos={ativos} aoEnviar={filtrar}>
        <BuscaDaLista
          rotulo="Buscar por descrição, pessoa, setor ou origem"
          valor={filtros.busca}
          aoBuscar={(busca) => aplicarJa({ busca })}
        />
        <CamposDePeriodo
          comProntos
          de={rascunho.de}
          ate={rascunho.ate}
          aoMudar={(mudanca) => definirRascunho((atual) => ({ ...atual, ...mudanca }))}
        />
        <Selecao rotulo="Estado" value={rascunho.estado ?? ''} aoMudar={mudar('estado')}>
          <option value="">Todos</option>
          {(Object.keys(ESTADO_DO_LANCAMENTO) as EstadoDoLancamento[]).map((estado) => (
            <option key={estado} value={estado}>
              {ESTADO_DO_LANCAMENTO[estado]}
            </option>
          ))}
        </Selecao>
        <SelecaoDeFiltro
          rotulo="Categoria"
          opcoes={categorias.dados?.map((c) => (c.ativa ? c : { ...c, nome: `${c.nome} (desativada)` }))}
          valor={rascunho.categoria_id}
          aoMudar={mudar('categoria_id')}
        />
        <Botao type="submit" variante="primario">
          Filtrar
        </Botao>
      </BarraDeFiltros>

      <FalhaDasOpcoes opcoes={categorias} frase="Não foi possível carregar as categorias." />
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erro)}</FalhaComNovaTentativa>

      <ResultadoDaBusca
        busca={filtros.busca}
        quantos={itens.length}
        temMais={temMais}
        pronta={carregada}
        vazio={temFiltro ? 'Nenhum lançamento com esses filtros.' : 'Nenhum lançamento encontrado.'}
        filtros={filtros}
        aoLimpar={() => definirFiltros({})}
        orientacao="As cobranças, as entradas, as saídas e os estornos do clube aparecem aqui."
      />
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
                      {reais(item.valor)}
                      {item.valor_realizado !== null && (
                        <span className="col-valor-detalhe">
                          {` (realizado ${reais(item.valor_realizado)})`}
                        </span>
                      )}
                    </span>
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Estado">
                    <SeloDeSituacao tom={tomDaSituacao(item.estado)}>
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
      <MaisDaLista
        temMais={temMais}
        carregando={carregando}
        falha={falha}
        aoCarregar={carregarSeguinte}
      />
    </Pagina>
  )
}
