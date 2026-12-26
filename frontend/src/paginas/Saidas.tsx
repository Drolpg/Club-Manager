import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  financeiro,
  type EstornoItem,
  type FiltrosSaidas,
  type ReferenciasGastos,
  type SaidaItem,
  type VisaoDoCaixa,
} from '../api/financeiro'
import { BuscaDaLista, ResultadoDaBusca } from '../CampoDeBusca'
import { Campo, FalhaComNovaTentativa, Pagina, Selecao, SelecaoDeFiltro } from '../componentes'
import { dataEHora, reais } from '../formatos'
import { ALVO_DO_ESTORNO, SITUACAO_DA_SAIDA, mensagemDosErros } from '../mensagens'
import { tomDaSituacao } from '../situacoes'
import {
  BarraDeFiltros,
  CabecalhoDaTabela,
  Cartao,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  EstadoVazio,
  LinhaDaTabela,
  LinkBotao,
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
import { CartoesDoCaixa } from './apoioSaidas'

type FilaRapida = 'todas' | 'envio' | 'prestacao' | 'atrasadas'

const FILAS: { valor: FilaRapida; rotulo: string }[] = [
  { valor: 'todas', rotulo: 'Todas' },
  { valor: 'envio', rotulo: 'Aguardando envio' },
  { valor: 'prestacao', rotulo: 'Prestações pendentes' },
  { valor: 'atrasadas', rotulo: 'Em atraso' },
]

interface FiltrosDaTela {
  fila?: FilaRapida
  situacao?: string
  categoria_id?: string
  setor_id?: string
  solicitante_id?: string
  de?: string
  ate?: string
  busca?: string
  /** O filtro da lista de estornos, no fim da tela. */
  alvo_tipo?: string
}

const NOME_DA_FILA = Object.fromEntries(FILAS.map((f) => [f.valor, f.rotulo])) as Record<FilaRapida, string>

function filtrosDaUrl(parametros: URLSearchParams): FiltrosDaTela {
  const ler = lerFiltros(parametros)
  return {
    ...ler.codigo('fila', NOME_DA_FILA),
    ...ler.codigo('situacao', SITUACAO_DA_SAIDA),
    ...ler.ids('categoria_id', 'setor_id', 'solicitante_id'),
    ...ler.dias('de', 'ate'),
    ...ler.codigo('alvo_tipo', ALVO_DO_ESTORNO),
    ...ler.busca(),
  }
}

/** Painel operacional de saídas financeiras, visão do caixa, filas e consulta de estornos. */
export function Saidas() {
  const [caixa, definirCaixa] = useState<VisaoDoCaixa | null>(null)
  const [refs, definirRefs] = useState<ReferenciasGastos | null>(null)
  // O dashboard abre esta tela já na fila pedida (por exemplo, `?fila=prestacao`).
  const [filtros, definirFiltros] = useFiltroDaUrl(filtrosDaUrl)
  const { fila = 'todas', situacao, categoria_id, setor_id, solicitante_id, de, ate, busca } = filtros
  const alvoEstorno = filtros.alvo_tipo ?? ''
  // Trocar o alvo dos estornos não refaz a consulta das saídas.
  const consulta = useMemo<FiltrosSaidas>(
    () => ({
      situacao,
      categoria_id,
      setor_id,
      solicitante_id,
      de,
      ate,
      pendentes_envio: fila === 'envio',
      pendentes_prestacao: fila === 'prestacao',
      atrasadas: fila === 'atrasadas',
      busca,
    }),
    [situacao, categoria_id, setor_id, solicitante_id, de, ate, fila, busca],
  )
  const [itens, definirItens] = useState<SaidaItem[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregada, definirCarregada] = useState(false)

  const [estornos, definirEstornos] = useState<EstornoItem[]>([])
  const [temMaisEstornos, definirTemMaisEstornos] = useState(false)
  const [estornosLidos, definirEstornosLidos] = useState(false)
  const cargaDoCaixa = useErroDaLista()
  const cargaDasSaidas = useErroDaLista()
  const cargaDosEstornos = useErroDaLista()
  const { erro: erroDoCaixa, definirErro: definirErroDoCaixa } = cargaDoCaixa
  const { erro: erroDasSaidas, definirErro: definirErroDasSaidas } = cargaDasSaidas
  const { erro: erroDosEstornos, definirErro: definirErroDosEstornos } = cargaDosEstornos

  useEffect(() => {
    Promise.all([financeiro.caixa(), financeiro.referenciasGastos()])
      .then(([cx, rf]) => {
        definirCaixa(cx)
        definirRefs(rf)
      })
      .catch(definirErroDoCaixa)
  }, [cargaDoCaixa.tentativa, definirErroDoCaixa])

  useEffect(() => {
    let vivo = true
    financeiro
      .saidas(consulta)
      .then((pag) => {
        if (!vivo) return
        definirItens(pag.itens)
        definirTemMais(pag.tem_mais)
        definirCarregada(true)
        definirErroDasSaidas(null)
      })
      .catch((falha) => vivo && definirErroDasSaidas(falha))
    return () => {
      vivo = false
      // A lista na tela ainda é a anterior: o cursor dela não serve à consulta nova.
      definirTemMais(false)
      definirCarregada(false)
    }
  }, [consulta, cargaDasSaidas.tentativa, definirErroDasSaidas])

  useEffect(() => {
    let vivo = true
    financeiro
      .estornos({ alvo_tipo: alvoEstorno || undefined })
      .then((pag) => {
        if (!vivo) return
        definirEstornos(pag.itens)
        definirTemMaisEstornos(pag.tem_mais)
        definirEstornosLidos(true)
        definirErroDosEstornos(null)
      })
      .catch((falha) => vivo && definirErroDosEstornos(falha))
    return () => {
      vivo = false
      // A lista na tela ainda é a anterior: o cursor dela não serve à consulta nova.
      definirTemMaisEstornos(false)
      definirEstornosLidos(false)
    }
  }, [alvoEstorno, cargaDosEstornos.tentativa, definirErroDosEstornos])

  /** Um botão só, que repete o que falhou: sem rede, o caixa e as duas listas caem juntos. */
  function tentarDeNovo() {
    for (const carga of [cargaDoCaixa, cargaDasSaidas, cargaDosEstornos]) {
      if (carga.erro) carga.tentarDeNovo()
    }
  }

  const maisSaidas = useCarregarMais(JSON.stringify(consulta))
  const maisEstornos = useCarregarMais(alvoEstorno)

  function carregarMaisSaidas() {
    const ultimo = itens.at(-1)
    if (!ultimo) return
    maisSaidas.carregarMais(
      () => financeiro.saidas({ ...consulta, antes: ultimo.id }),
      (pag) => {
        definirItens((atuais) => [...atuais, ...pag.itens])
        definirTemMais(pag.tem_mais)
        definirErroDasSaidas(null)
      },
    )
  }

  useLugarNaLista({
    itens: itens.length,
    temMais,
    carregando: maisSaidas.carregando,
    carregarSeguinte: carregarMaisSaidas,
    pronta: caixa !== null || erroDoCaixa !== null,
  })

  function carregarMaisEstornos() {
    const ultimo = estornos.at(-1)
    if (!ultimo) return
    maisEstornos.carregarMais(
      () => financeiro.estornos({ alvo_tipo: alvoEstorno || undefined, antes: ultimo.id }),
      (pag) => {
        definirEstornos((atuais) => [...atuais, ...pag.itens])
        definirTemMaisEstornos(pag.tem_mais)
        definirErroDosEstornos(null)
      },
    )
  }

  const escolherFila = (nova: FilaRapida) =>
    definirFiltros({ ...filtros, fila: nova === 'todas' ? undefined : nova })

  const ativos = [
    filtros.busca,
    filtros.situacao,
    filtros.categoria_id,
    filtros.setor_id,
    filtros.solicitante_id,
    filtros.de,
    filtros.ate,
  ].filter(Boolean).length

  const escolherAlvo = (alvo_tipo: string) => definirFiltros({ ...filtros, alvo_tipo })

  return (
    <Pagina
      titulo="Saídas e gastos"
      acoes={<LinkBotao to="/gastos/novo" variante="primario">Pedir gasto</LinkBotao>}
    >
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>
        {mensagemDosErros(erroDoCaixa, erroDasSaidas, erroDosEstornos)}
      </FalhaComNovaTentativa>
      {caixa && <CartoesDoCaixa caixa={caixa} emDestaque />}

      <Opcoes rotulo="Filas operacionais" opcoes={FILAS} valor={fila} aoEscolher={escolherFila} />

      <BarraDeFiltros rotulo="Filtrar saídas" ativos={ativos}>
        <BuscaDaLista
          rotulo="Buscar por descrição"
          valor={filtros.busca}
          aoBuscar={(busca) => definirFiltros({ ...filtros, busca })}
        />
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
        <SelecaoDeFiltro
          rotulo="Categoria"
          opcoes={refs?.categorias_saida}
          valor={filtros.categoria_id}
          aoMudar={(categoria_id) => definirFiltros({ ...filtros, categoria_id })}
        />
        <SelecaoDeFiltro
          rotulo="Setor"
          todos="Todos"
          opcoes={refs?.setores}
          valor={filtros.setor_id}
          aoMudar={(setor_id) => definirFiltros({ ...filtros, setor_id })}
        />
        <SelecaoDeFiltro
          rotulo="Solicitante"
          todos="Todos"
          opcoes={refs?.diretores_ativos}
          valor={filtros.solicitante_id}
          aoMudar={(solicitante_id) => definirFiltros({ ...filtros, solicitante_id })}
        />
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

      <ResultadoDaBusca
        busca={filtros.busca}
        quantos={itens.length}
        temMais={temMais}
        pronta={carregada}
        vazio="Nenhuma saída encontrada."
        filtros={{ ...filtros, alvo_tipo: undefined }}
        aoLimpar={() => definirFiltros({ alvo_tipo: filtros.alvo_tipo })}
        orientacao='Uma saída nasce de um pedido de gasto aprovado. Para começar, use "Pedir gasto".'
      />
      {itens.length > 0 && (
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
                      <SeloDeSituacao tom={tomDaSituacao(item.situacao)}>
                        {SITUACAO_DA_SAIDA[item.situacao] ?? item.situacao}
                      </SeloDeSituacao>
                      {item.em_atraso && <SeloDeSituacao tom="erro">(Em atraso)</SeloDeSituacao>}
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

      <MaisDaLista
        temMais={temMais}
        carregando={maisSaidas.carregando}
        falha={maisSaidas.falha}
        aoCarregar={carregarMaisSaidas}
      />

      <Cartao aria-label="Estornos registrados" titulo="Estornos registrados">
        <Selecao rotulo="Alvo do estorno" value={alvoEstorno} aoMudar={escolherAlvo}>
          <option value="">Todos</option>
          {Object.entries(ALVO_DO_ESTORNO).map(([codigo, rotulo]) => (
            <option key={codigo} value={codigo}>
              {rotulo}
            </option>
          ))}
        </Selecao>
        {estornosLidos && estornos.length === 0 && <EstadoVazio>Nenhum estorno registrado.</EstadoVazio>}
        {estornos.length > 0 && (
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
        <MaisDaLista
          temMais={temMaisEstornos}
          carregando={maisEstornos.carregando}
          falha={maisEstornos.falha}
          aoCarregar={carregarMaisEstornos}
          rotulo="Carregar mais estornos"
        />
      </Cartao>
    </Pagina>
  )
}
