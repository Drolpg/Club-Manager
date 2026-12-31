import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  pedidosDeRelatorio,
  relatorioNaTela,
  type ConsultaDeRelatorio,
  type FormaDosParametros,
  type NovoPedido,
  type PedidoDeRelatorio,
  type RelatorioNaTela,
  type TipoDeRelatorio,
} from '../api/relatorios'
import { CamposDePeriodo } from '../CampoDeData'
import { CampoDeMes } from '../CampoDeMes'
import { Alerta, FalhaComNovaTentativa, Pagina, Selecao } from '../componentes'
import { EXPLICACAO_DO_RELATORIO } from '../explicacoes'
import { avisoDoPeriodo, dataCurta, dataEHora, hoje } from '../formatos'
import { SITUACAO_DO_PEDIDO_DE_RELATORIO, errosPorCampo, mensagemDosErros } from '../mensagens'
import {
  PERIODOS_EM_DIAS,
  PERIODOS_EM_MESES,
  mesesProntos,
  periodoPronto,
  type PeriodoPronto,
} from '../periodos'
import { useProtecao } from '../saidaProtegida'
import { tomDaSituacao } from '../situacoes'
import {
  Botao,
  CabecalhoDaTabela,
  Cartao,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  EstadoVazio,
  LinhaDaTabela,
  Opcoes,
  SeloDeSituacao,
  Tabela,
  TabelaDados,
} from '../ui'
import { MaisDaLista } from '../MaisDaLista'
import { useCarregarMais } from '../useCarregarMais'
import { useErroDaLista } from '../useErroDaLista'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useOrdemDasRespostas } from '../useOrdemDasRespostas'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { ResultadoNaTela } from './ResultadoNaTela'

/** Enquanto há pedido na fila ou gerando, a lista é consultada de novo neste intervalo. */
export const INTERVALO_DOS_PEDIDOS_MS = 3000

interface Rascunho {
  mes?: string
  de?: string
  ate?: string
  /** O período pronto que preencheu as datas; some quando uma delas muda. */
  pronto?: PeriodoPronto
  soPendentes: boolean
}

const MES_DE_FIM_ANTES = 'O mês de fim vem antes do de início.'

const VAZIO: Rascunho = { soPendentes: false }

/** Os relatórios que se abrem com um toque, sem escolher nada. */
const ATALHOS: { codigo: string; rotulo: string; parametros: () => Record<string, unknown> }[] = [
  { codigo: 'EXTRATO', rotulo: 'Extrato do mês', parametros: () => ({ mes: hoje().slice(0, 7) }) },
  { codigo: 'INADIMPLENCIA', rotulo: 'Inadimplência de hoje', parametros: () => ({}) },
]

/** Os parâmetros que a API espera, pela forma do tipo; quem valida é a API. */
function parametrosDe(forma: FormaDosParametros, rascunho: Rascunho): Record<string, unknown> {
  if (forma === 'NENHUM') return {}
  if (forma === 'MESES') return { de: rascunho.de, ate: rascunho.ate }
  const periodo: Record<string, unknown> = rascunho.mes
    ? { mes: rascunho.mes }
    : { de: rascunho.de, ate: rascunho.ate }
  return forma === 'PERIODO_E_PENDENTES' ? { ...periodo, so_pendentes: rascunho.soPendentes } : periodo
}

/** Os parâmetros do pedido em texto: o período, e "só pendentes" quando marcado. */
function textoDosParametros(parametros: Record<string, unknown>): string {
  const { de, ate, so_pendentes: soPendentes } = parametros as {
    de?: string
    ate?: string
    so_pendentes?: boolean
  }
  const periodo = de && ate ? `${dataCurta(de)} a ${dataCurta(ate)}` : '—'
  return soPendentes ? `${periodo}, só pendentes` : periodo
}

/** Para pedir de novo: o pedido guarda as datas; o fluxo de caixa pede meses (AAAA-MM). */
function parametrosParaRepetir(pedido: PedidoDeRelatorio, tipo?: TipoDeRelatorio): Record<string, unknown> {
  if (tipo?.parametros !== 'MESES') return pedido.parametros
  const { de, ate } = pedido.parametros as { de: string; ate: string }
  return { de: de.slice(0, 7), ate: ate.slice(0, 7) }
}

const emAndamento = (pedido: PedidoDeRelatorio) =>
  pedido.situacao === 'NA_FILA' || pedido.situacao === 'GERANDO'

/**
 * Relatórios (RF-105 a RF-111, RF-144): pedir um relatório em PDF ou CSV e acompanhar os próprios pedidos. A
 * API diz quais tipos o usuário pode gerar e confere tudo de novo; o site só mostra e pede.
 */
export function Relatorios() {
  const [tipos, definirTipos] = useState<TipoDeRelatorio[]>([])
  const [codigo, definirCodigo] = useState('')
  const [formato, definirFormato] = useState('')
  const [rascunho, definirRascunho] = useState<Rascunho>(VAZIO)
  const [erro, definirErro] = useState<unknown>(null)
  const [erroDaLista, definirErroDaLista] = useState<unknown>(null)
  const cargaDosTipos = useErroDaLista()
  const { definirErro: definirErroDosTipos } = cargaDosTipos
  const [aviso, definirAviso] = useState('')
  const [pedidos, definirPedidos] = useState<PedidoDeRelatorio[]>([])
  // `null` até a primeira resposta. Depois, só o "Carregar mais" sabe se há outra página.
  const [temMais, definirTemMais] = useState<boolean | null>(null)
  const pedirLista = useOrdemDasRespostas()
  const maisPedidos = useCarregarMais('')
  // Fica na tela até outro ser pedido: mexer no formulário não troca os números que a pessoa está lendo.
  const [aberto, definirAberto] = useState<{
    vez: number
    consulta: ConsultaDeRelatorio
    relatorio: RelatorioNaTela
  } | null>(null)
  const chave = useChaveDeEnvio()
  const { enviando, travar } = useTravaDeEnvio()
  const protecao = useProtecao(enviando)

  const tipo = tipos.find((t) => t.codigo === codigo)

  useEffect(() => {
    pedidosDeRelatorio
      .tipos()
      .then((lista) => {
        definirTipos(lista)
        definirCodigo(lista[0]?.codigo ?? '')
        definirFormato(lista[0]?.formatos[0] ?? '')
      })
      .catch(definirErroDosTipos)
  }, [cargaDosTipos.tentativa, definirErroDosTipos])

  const atualizar = useCallback(() => {
    const ehAtual = pedirLista()
    pedidosDeRelatorio
      .listar()
      .then((pagina) => {
        if (!ehAtual()) return
        const daPagina = new Set(pagina.itens.map((p) => p.id))
        definirPedidos((atuais) => [...pagina.itens, ...atuais.filter((p) => !daPagina.has(p.id))])
        definirTemMais((atual) => atual ?? pagina.tem_mais)
        definirErroDaLista(null)
      })
      .catch((falha: unknown) => ehAtual() && definirErroDaLista(falha))
  }, [pedirLista])

  useEffect(atualizar, [atualizar])

  /** Repete só o que falhou: os tipos do formulário, a lista ou os dois. */
  function tentarDeNovo() {
    if (cargaDosTipos.erro) cargaDosTipos.tentarDeNovo()
    if (!erroDaLista) return
    definirErroDaLista(null)
    atualizar()
  }

  const andando = pedidos.some(emAndamento)
  useEffect(() => {
    if (!andando) return undefined
    const intervalo = setInterval(atualizar, INTERVALO_DOS_PEDIDOS_MS)
    return () => clearInterval(intervalo)
  }, [andando, atualizar])

  function escolherTipo(novo: string) {
    definirCodigo(novo)
    definirFormato(tipos.find((t) => t.codigo === novo)?.formatos[0] ?? '')
    definirRascunho(VAZIO)
    protecao.terminou()
  }

  function enviar(novo: NovoPedido, aoConcluir?: () => void) {
    void travar(async () => {
      definirAviso('')
      try {
        await pedidosDeRelatorio.pedir(chave, novo)
        definirErro(null)
        aoConcluir?.()
        definirAviso('Pedido na fila. Você recebe um aviso quando o arquivo ficar pronto.')
        atualizar()
      } catch (falha) {
        definirErro(falha)
      }
    })
  }

  function verNaTela(consulta: ConsultaDeRelatorio) {
    void travar(async () => {
      definirAviso('')
      try {
        const relatorio = await relatorioNaTela(consulta)
        definirErro(null)
        definirAberto((atual) => ({ vez: (atual?.vez ?? 0) + 1, consulta, relatorio }))
      } catch (falha) {
        definirErro(falha)
      }
    })
  }

  function pedir(evento: FormEvent) {
    evento.preventDefault()
    if (!tipo) return
    enviar(
      { tipo: tipo.codigo, formato, parametros: parametrosDe(tipo.parametros, rascunho) },
      protecao.terminou,
    )
  }

  function carregarMais() {
    const ultimo = pedidos[pedidos.length - 1]
    maisPedidos.carregarMais(
      () => pedidosDeRelatorio.listar(ultimo.id),
      (pagina) => {
        definirPedidos((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
      },
    )
  }

  const campos = errosPorCampo(erro)
  const mudarPeriodo = (mudanca: Omit<Partial<Rascunho>, 'soPendentes'>) =>
    definirRascunho((atual) => ({ ...atual, pronto: undefined, ...mudanca }))
  // O mês vale no lugar de "De" e "Até": as datas que um período pronto pôs ali sairiam do pedido sem aviso.
  const mudarMes = (mes: string) =>
    mudarPeriodo({ mes: mes || undefined, ...(rascunho.pronto && { de: undefined, ate: undefined }) })
  const usarPronto = (pronto: PeriodoPronto, datas: { de: string; ate: string }) => {
    protecao.mexeu()
    mudarPeriodo({ mes: undefined, ...datas, pronto })
  }

  const atalhos = ATALHOS.filter(({ codigo: doAtalho }) =>
    tipos.some((t) => t.codigo === doAtalho && t.em_tela),
  )

  return (
    <Pagina titulo="Relatórios">
      {atalhos.length > 0 && (
        <div className="grupo-botoes" role="group" aria-label="Ver agora">
          {atalhos.map(({ codigo: doAtalho, rotulo, parametros }) => (
            <Botao
              key={doAtalho}
              type="button"
              disabled={enviando}
              onClick={() => verNaTela({ tipo: doAtalho, parametros: parametros() })}
            >
              {rotulo}
            </Botao>
          ))}
        </div>
      )}
      <Cartao titulo="Pedir relatório">
        <form onSubmit={pedir} aria-label="Pedir relatório" className="pilha">
          <div className="grade-duas-colunas">
            <Selecao
              rotulo="Relatório"
              explicacao={EXPLICACAO_DO_RELATORIO[codigo]}
              value={codigo}
              aoMudar={escolherTipo}
            >
              {tipos.map((t) => (
                <option key={t.codigo} value={t.codigo}>
                  {t.nome}
                </option>
              ))}
            </Selecao>
            <Selecao rotulo="Formato" value={formato} aoMudar={definirFormato}>
              {(tipo?.formatos ?? []).map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </Selecao>
          </div>
          {(tipo?.parametros === 'PERIODO' || tipo?.parametros === 'PERIODO_E_PENDENTES') && (
            <fieldset onChange={protecao.aoPreencher}>
              <legend>Período: um mês, ou de e até</legend>
              <div className="pilha">
                <Opcoes
                  rotulo="Períodos prontos"
                  opcoes={PERIODOS_EM_DIAS}
                  valor={rascunho.pronto}
                  aoEscolher={(pronto) => usarPronto(pronto, periodoPronto(pronto, hoje()))}
                />
                <CampoDeMes
                  rotulo="Mês"
                  max={hoje().slice(0, 7)}
                  valor={rascunho.mes ?? ''}
                  aoMudar={mudarMes}
                  erros={campos.mes}
                />
                <div className="grade-duas-colunas">
                  <CamposDePeriodo
                    de={rascunho.de}
                    ate={rascunho.ate}
                    maximoDoInicio={hoje()}
                    erros={campos}
                    aoMudar={mudarPeriodo}
                  />
                </div>
                {tipo.parametros === 'PERIODO_E_PENDENTES' && (
                  <label className="opcao">
                    <input
                      type="checkbox"
                      checked={rascunho.soPendentes}
                      onChange={(e) =>
                        definirRascunho((atual) => ({ ...atual, soPendentes: e.target.checked }))
                      }
                    />
                    Só pendentes
                  </label>
                )}
              </div>
            </fieldset>
          )}
          {tipo?.parametros === 'MESES' && (
            <fieldset onChange={protecao.aoPreencher}>
              <legend>Meses</legend>
              <div className="pilha">
                <Opcoes
                  rotulo="Períodos prontos"
                  opcoes={PERIODOS_EM_MESES}
                  valor={rascunho.pronto}
                  aoEscolher={(pronto) => usarPronto(pronto, mesesProntos(pronto, hoje()))}
                />
                <div className="grade-duas-colunas">
                  <CampoDeMes
                    rotulo="Do mês"
                    max={hoje().slice(0, 7)}
                    valor={rascunho.de ?? ''}
                    aoMudar={(de) => mudarPeriodo({ de: de || undefined })}
                    erros={campos.de}
                  />
                  <CampoDeMes
                    rotulo="Até o mês"
                    valor={rascunho.ate ?? ''}
                    aviso={avisoDoPeriodo(rascunho.de, rascunho.ate, MES_DE_FIM_ANTES)}
                    aoMudar={(ate) => mudarPeriodo({ ate: ate || undefined })}
                    erros={campos.ate}
                  />
                </div>
              </div>
            </fieldset>
          )}
          <p className="ajuda">
            {tipo?.em_tela && 'Na tela cabem até 12 meses. '}O arquivo fica disponível por 7 dias depois de pronto.
          </p>
          <div className="grupo-botoes">
            {tipo?.em_tela && (
              <Botao
                type="button"
                variante="primario"
                disabled={enviando}
                onClick={() =>
                  verNaTela({ tipo: tipo.codigo, parametros: parametrosDe(tipo.parametros, rascunho) })
                }
              >
                Ver na tela
              </Botao>
            )}
            <Botao type="submit" variante={tipo?.em_tela ? undefined : 'primario'} disabled={!tipo || enviando}>
              Pedir
            </Botao>
          </div>
        </form>
      </Cartao>

      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>
        {mensagemDosErros(cargaDosTipos.erro, erroDaLista)}
      </FalhaComNovaTentativa>
      <Alerta>{mensagemDosErros(erro)}</Alerta>
      <Alerta variante="ok">{aviso || null}</Alerta>

      {aberto && (
        <ResultadoNaTela
          key={aberto.vez}
          consulta={aberto.consulta}
          relatorio={aberto.relatorio}
          formatos={tipos.find((t) => t.codigo === aberto.consulta.tipo)?.formatos ?? []}
          enviando={enviando}
          aoExportar={(novo) => enviar({ ...aberto.consulta, formato: novo })}
          aoFechar={() => definirAberto(null)}
        />
      )}

      <h2>Meus relatórios</h2>
      {temMais !== null && !pedidos.length && (
        <EstadoVazio>Você ainda não pediu nenhum relatório.</EstadoVazio>
      )}
      {pedidos.length > 0 && (
        <Tabela>
          <TabelaDados aria-label="Meus relatórios">
            <CabecalhoDaTabela>
              <LinhaDaTabela>
                <ColunaDaTabela>Relatório</ColunaDaTabela>
                <ColunaDaTabela>Formato</ColunaDaTabela>
                <ColunaDaTabela>Parâmetros</ColunaDaTabela>
                <ColunaDaTabela className="col-data">Pedido em</ColunaDaTabela>
                <ColunaDaTabela>Situação</ColunaDaTabela>
                <ColunaDaTabela className="col-data">Disponível até</ColunaDaTabela>
                <ColunaDaTabela>Ação</ColunaDaTabela>
              </LinhaDaTabela>
            </CabecalhoDaTabela>
            <CorpoDaTabela>
              {pedidos.map((p) => (
                <LinhaDaTabela key={p.id}>
                  <CelulaDaTabela rotulo="Relatório" principal>
                    {p.tipo_nome}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Formato">{p.formato}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Parâmetros">{textoDosParametros(p.parametros)}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Pedido em" className="col-data">
                    {dataEHora.format(new Date(p.pedido_em))}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Situação">
                    <SeloDeSituacao tom={tomDaSituacao(p.situacao)}>
                      {SITUACAO_DO_PEDIDO_DE_RELATORIO[p.situacao] ?? p.situacao}
                    </SeloDeSituacao>
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Disponível até" className="col-data">
                    {p.disponivel && p.expira_em ? dataEHora.format(new Date(p.expira_em)) : '—'}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Ação">
                    <div className="grupo-botoes">
                      {p.disponivel && <a href={pedidosDeRelatorio.arquivo(p.id)}>Baixar</a>}
                      {(p.situacao === 'EXPIRADO' || p.situacao === 'FALHOU') && (
                        <Botao
                          tamanho="pequeno"
                          variante="secundario"
                          disabled={enviando}
                          onClick={() =>
                            enviar({
                              tipo: p.tipo,
                              formato: p.formato,
                              parametros: parametrosParaRepetir(
                                p,
                                tipos.find((t) => t.codigo === p.tipo),
                              ),
                            })
                          }
                        >
                          Pedir de novo
                        </Botao>
                      )}
                    </div>
                  </CelulaDaTabela>
                </LinhaDaTabela>
              ))}
            </CorpoDaTabela>
          </TabelaDados>
        </Tabela>
      )}
      <MaisDaLista
        temMais={!!temMais}
        carregando={maisPedidos.carregando}
        falha={maisPedidos.falha}
        aoCarregar={carregarMais}
      />
    </Pagina>
  )
}
