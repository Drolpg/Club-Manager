import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import {
  PERM_ENTRADAS_REGISTRAR,
  TIPO_DECISAO_FINANCEIRO,
  financeiro,
  urlComprovanteEntrada,
  type AcaoEntrada,
  type Entrada,
  type FiltrosEntradas,
  type ResumoEntradas,
} from '../api/financeiro'
import { BuscaDaLista, ResultadoDaBusca } from '../CampoDeBusca'
import { CampoDeData, CamposDePeriodo } from '../CampoDeData'
import { Alerta, Campo, FalhaComNovaTentativa, Pagina, Selecao, SelecaoDeFiltro } from '../componentes'
import { dataCurta, hoje, reais, valorParaApi } from '../formatos'
import { SITUACAO_DA_ENTRADA, errosPorCampo, mensagemDoErro, mensagemDosErros } from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { tomDaSituacao } from '../situacoes'
import { BarraDeFiltros, Botao, Cartao, Informacao, LinhaDeItem, SeloDeSituacao } from '../ui'
import { falhaDaAcao, ficouSemResposta } from '../useAcaoAberta'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useMotivosPorTipo, usePodeFinanceiro } from '../useFinanceiro'
import { lerFiltros, useFiltroDaUrl } from '../useFiltroDaUrl'
import { useLugarNaLista } from '../useLugarNaLista'
import { useOpcoes } from '../useOpcoes'
import { useDescarte, type AvisosDoFormulario } from '../useDescarte'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { AreaDeTexto, SeletorDeMotivo } from './apoioFinanceiro'
import { BlocoEstorno } from './apoioSaidas'
import { MaisDaLista } from '../MaisDaLista'
import { useCarregarMais } from '../useCarregarMais'
import { useOrdemDasRespostas } from '../useOrdemDasRespostas'

const TIPO_DECISAO_ENTRADA: Record<AcaoEntrada, string> = {
  validar: TIPO_DECISAO_FINANCEIRO.entrada_validar,
  rejeitar: TIPO_DECISAO_FINANCEIRO.entrada_rejeitar,
  estornar: TIPO_DECISAO_FINANCEIRO.estornar,
}

const DECISAO_NAO_VALE_MAIS =
  'Esta entrada mudou depois que você a abriu, e esta decisão não vale mais. Veja a situação atual.'

const DECISAO_FEITA: Record<AcaoEntrada, string> = {
  validar: 'Entrada validada.',
  rejeitar: 'Entrada rejeitada.',
  estornar: 'Entrada estornada.',
}

const ROTULO_DECISAO_ENTRADA: Record<AcaoEntrada, string> = {
  validar: 'Validar entrada',
  rejeitar: 'Rejeitar entrada',
  estornar: 'Estornar entrada',
}

function FormularioDecisaoEntrada({
  entradaId,
  acao,
  aoConcluir,
  aoFicarSemResposta,
  aoFechar,
  avisos,
}: {
  avisos: AvisosDoFormulario
  entradaId: string
  acao: AcaoEntrada
  aoConcluir: () => void
  aoFicarSemResposta: (falha: unknown) => void
  aoFechar: () => void
}) {
  const motivos = useMotivosPorTipo(TIPO_DECISAO_ENTRADA[acao])
  const [motivoId, definirMotivoId] = useState('')
  const [texto, definirTexto] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const { enviando, travar } = useTravaDeEnvio()
  const { aoEnviar } = avisos
  useEffect(() => aoEnviar(enviando), [aoEnviar, enviando])
  const campos = errosPorCampo(erro)

  async function decidir() {
    definirErro(null)
    try {
      if (acao === 'validar') {
        await financeiro.validarEntrada(entradaId, { motivo_id: motivoId, texto })
      } else if (acao === 'rejeitar') {
        await financeiro.rejeitarEntrada(entradaId, { motivo_id: motivoId, texto })
      } else {
        await financeiro.estornarEntrada(entradaId, { motivo_id: motivoId, justificativa: texto })
      }
      aoConcluir()
    } catch (motivo) {
      const falha = falhaDaAcao(motivo)
      definirErro(falha)
      if (ficouSemResposta(falha)) aoFicarSemResposta(falha)
    }
  }

  function confirmar(evento: FormEvent) {
    evento.preventDefault()
    void travar(decidir)
  }

  const varianteConfirmar = acao === 'validar' ? 'primario' : 'perigo'

  return (
    <form aria-label={ROTULO_DECISAO_ENTRADA[acao]} onSubmit={confirmar} onChange={avisos.aoPreencher}>
      <SeletorDeMotivo
        motivos={motivos}
        valor={motivoId}
        aoMudar={definirMotivoId}
        erros={campos.motivo_id}
      />
      <AreaDeTexto
        rotulo={acao === 'estornar' ? 'Justificativa' : 'Texto (opcional)'}
        valor={texto}
        aoMudar={definirTexto}
        erros={acao === 'estornar' ? campos.justificativa : campos.texto}
      />
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      <div className="grupo-opcoes">
        <Botao type="submit" variante={varianteConfirmar} disabled={enviando}>
          Confirmar
        </Botao>
        <Botao type="button" variante="secundario" onClick={aoFechar}>
          Fechar
        </Botao>
      </div>
    </form>
  )
}

/**
 * Os filtros da lista ou, no lugar deles, uma entrada só: é como se chega aqui para validar uma devolução.
 */
interface FiltrosDaTela extends FiltrosEntradas {
  entrada?: string
}

function filtrosDaUrl(parametros: URLSearchParams): FiltrosDaTela {
  const ler = lerFiltros(parametros)
  return {
    ...ler.codigo('situacao', SITUACAO_DA_ENTRADA),
    ...ler.ids('categoria_id', 'entrada'),
    ...ler.dias('de', 'ate'),
    ...ler.busca(),
  }
}

async function buscarEntradas({ entrada, ...filtros }: FiltrosDaTela) {
  if (entrada) return { itens: [await financeiro.entrada(entrada)], tem_mais: false }
  return financeiro.entradas(filtros)
}

const buscarCategorias = () => financeiro.categorias({ natureza: 'ENTRADA' })

/** Entradas sem devedor e devoluções de saída: registro, validação, rejeição e resumo consolidado. */
export function Entradas() {
  const podeRegistrar = usePodeFinanceiro(PERM_ENTRADAS_REGISTRAR)
  const fileId = useId()

  // O Início abre esta tela já filtrada (`?situacao=EM_VALIDACAO`).
  const [filtros, definirFiltros] = useFiltroDaUrl(filtrosDaUrl)
  const filtrar = (novos: FiltrosEntradas) => definirFiltros({ ...filtros, ...novos, entrada: undefined })
  const asCategorias = useOpcoes(buscarCategorias)
  const categorias = asCategorias.dados ?? []
  const [itens, definirItens] = useState<Entrada[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregada, definirCarregada] = useState(false)
  const [resumo, definirResumo] = useState<ResumoEntradas | null>(null)
  const [decidindo, definirDecidindo] = useState<{
    id: string
    acao: AcaoEntrada
    /** A do envio que caiu: a entrada pode ter mudado por ele. */
    falha?: unknown
  } | null>(null)
  // O do formulário não sai quando a lista carrega, e o da lista e o do total saem.
  const [erro, definirErro] = useState<unknown>(null)
  const [registrada, definirRegistrada] = useState(false)
  const [decidida, definirDecidida] = useState<AcaoEntrada | null>(null)
  const descarte = useDescarte()
  const [erroDaLista, definirErroDaLista] = useState<unknown>(null)
  const [erroDoTotal, definirErroDoTotal] = useState<unknown>(null)
  const [recarga, definirRecarga] = useState(0)
  const [recargaDoTotal, definirRecargaDoTotal] = useState(0)
  const pedir = useOrdemDasRespostas()
  const chave = useChaveDeEnvio()
  const { enviando, travar } = useTravaDeEnvio()
  const protecao = useProtecao(enviando)

  const [categoriaId, definirCategoriaId] = useState('')
  const [valor, definirValor] = useState('')
  const [data, definirData] = useState('')
  const [origem, definirOrigem] = useState('')
  const [evidencia, definirEvidencia] = useState('')
  const [comprovante, definirComprovante] = useState<File | null>(null)
  // O navegador guarda o nome do arquivo no campo: só um campo novo o esvazia depois de registrar.
  const [campoDeArquivo, definirCampoDeArquivo] = useState(0)

  const { categoria_id, de, ate, busca } = filtros
  useEffect(() => {
    // Só vale a resposta do pedido mais novo: outra traria o total de outro filtro.
    let vivo = true
    financeiro
      .resumoEntradas({ categoria_id, de, ate, busca })
      .then((novo) => {
        if (!vivo) return
        definirResumo(novo)
        definirErroDoTotal(null)
      })
      .catch((falha) => {
        if (!vivo) return
        definirResumo(null)
        definirErroDoTotal(falha)
      })
    return () => {
      vivo = false
    }
  }, [categoria_id, de, ate, busca, recarga, recargaDoTotal])

  useEffect(() => {
    let vivo = true
    const ehAtual = pedir()
    buscarEntradas(filtros)
      .then((pagina) => {
        if (!vivo) return
        // O detalhe pedido depois da lista é mais novo que ela: esse item fica como está na tela.
        const velhos = new Set(pagina.itens.filter((item) => !ehAtual(item.id)).map((item) => item.id))
        definirItens((atuais) =>
          pagina.itens.map((item) =>
            velhos.has(item.id) ? (atuais.find((atual) => atual.id === item.id) ?? item) : item,
          ),
        )
        definirTemMais(pagina.tem_mais)
        definirCarregada(true)
        definirErroDaLista(null)
      })
      .catch((falha) => vivo && definirErroDaLista(falha))
    return () => {
      vivo = false
      // A lista na tela ainda é a anterior: o cursor dela não serve à consulta nova.
      definirTemMais(false)
      definirCarregada(false)
    }
  }, [filtros, recarga, pedir])

  /** Repete só o que falhou. A recarga da lista já traz o total. */
  function tentarDeNovo() {
    if (asCategorias.falha) asCategorias.tentarDeNovo()
    if (erroDaLista) definirRecarga((r) => r + 1)
    else if (erroDoTotal) definirRecargaDoTotal((r) => r + 1)
    definirErroDaLista(null)
    definirErroDoTotal(null)
  }

  /** Troca só o item: a lista recarregada poderia vir sem ele, e o formulário aberto nele se perderia. */
  async function atualizarItem(id: string) {
    const ehAtual = pedir()
    try {
      const atual = await financeiro.entrada(id)
      if (!ehAtual(id)) return
      definirItens((atuais) => atuais.map((item) => (item.id === id ? atual : item)))
      definirRecargaDoTotal((r) => r + 1)
    } catch (falha) {
      definirErroDaLista(falha)
    }
  }

  async function registrar() {
    definirErro(null)
    definirRegistrada(false)
    try {
      await financeiro.registrarEntrada(chave, {
        categoria_id: categoriaId,
        valor: valorParaApi(valor),
        data,
        origem,
        evidencia_texto: evidencia,
        comprovante,
      })
      definirValor('')
      definirOrigem('')
      definirEvidencia('')
      definirComprovante(null)
      definirCampoDeArquivo((atual) => atual + 1)
      definirRegistrada(true)
      protecao.terminou()
      definirRecarga((r) => r + 1)
    } catch (falha) {
      definirErro(falha)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void travar(registrar)
  }

  function abrirDecisao(id: string, acao: AcaoEntrada) {
    if (decidindo?.id === id && decidindo.acao === acao) return
    descarte.antesDeDescartar(() => {
      definirDecidida(null)
      definirDecidindo({ id, acao })
    })
  }

  const { carregando, falha, carregarMais } = useCarregarMais(JSON.stringify([filtros, recarga]))

  function carregarSeguinte() {
    const ultimo = itens[itens.length - 1]
    if (!ultimo) return
    const ehAtual = pedir()
    carregarMais(
      () => buscarEntradas({ ...filtros, antes: ultimo.id }),
      (pagina) => {
        // Registra a vez de cada item: um detalhe pedido antes desta página não vale mais.
        pagina.itens.forEach((item) => ehAtual(item.id))
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
        definirErroDaLista(null)
      },
    )
  }
  useLugarNaLista({ itens: itens.length, temMais, carregando, carregarSeguinte })

  // Fora da lista ou sem a ação na API, o formulário não serve mais: a tela diz por que ele saiu.
  const emDecisao = decidindo && itens.find((item) => item.id === decidindo.id)
  const decisaoCaiu = decidindo !== null && carregada && !emDecisao?.acoes.includes(decidindo.acao)
  const { terminou: decisaoTerminou } = descarte
  useEffect(() => {
    if (decisaoCaiu) decisaoTerminou()
  }, [decisaoCaiu, decisaoTerminou])

  const campos = errosPorCampo(erro)
  const ativos = [
    filtros.busca,
    filtros.situacao,
    filtros.categoria_id,
    filtros.de,
    filtros.ate,
  ].filter(Boolean).length

  return (
    <Pagina titulo="Entradas sem devedor">
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>
        {mensagemDosErros(asCategorias.falha, erroDaLista, erroDoTotal)}
      </FalhaComNovaTentativa>
      {resumo && (
        <Cartao>
          <p className="total-da-lista">
            Total validado: {reais(resumo.total)} ({resumo.quantidade})
            <Informacao sobre="totalValidado" />
          </p>
        </Cartao>
      )}

      <BarraDeFiltros rotulo="Filtrar entradas" ativos={ativos}>
        <BuscaDaLista
          rotulo="Buscar por origem"
          valor={filtros.busca}
          aoBuscar={(busca) => filtrar({ busca })}
        />
        <Selecao
          rotulo="Situação"
          value={filtros.situacao ?? ''}
          aoMudar={(situacao) => filtrar({ situacao: situacao || undefined })}
        >
          <option value="">Todas</option>
          {Object.entries(SITUACAO_DA_ENTRADA).map(([codigo, rotulo]) => (
            <option key={codigo} value={codigo}>
              {rotulo}
            </option>
          ))}
        </Selecao>
        <SelecaoDeFiltro
          rotulo="Categoria"
          opcoes={categorias}
          valor={filtros.categoria_id}
          aoMudar={(categoria_id) => filtrar({ categoria_id })}
        />
        <CamposDePeriodo comProntos de={filtros.de} ate={filtros.ate} aoMudar={filtrar} />
      </BarraDeFiltros>
      <ResultadoDaBusca
        busca={filtros.entrada ? undefined : filtros.busca}
        quantos={itens.length}
        temMais={temMais}
        pronta={carregada}
        vazio="Nenhuma entrada encontrada."
        filtros={filtros}
        aoLimpar={() => definirFiltros({})}
        orientacao={
          podeRegistrar
            ? 'Registre a primeira no formulário desta página.'
            : 'As doações, as rendas e as outras entradas do clube aparecem aqui.'
        }
      />

      {filtros.entrada && (
        <div className="grupo-opcoes">
          <p>Mostrando só uma entrada.</p>
          <Botao type="button" tamanho="pequeno" onClick={() => filtrar({})}>
            Ver todas as entradas
          </Botao>
        </div>
      )}

      <Alerta>
        {decisaoCaiu &&
          (emDecisao
            ? decidindo.falha
              ? mensagemDoErro(decidindo.falha)
              : DECISAO_NAO_VALE_MAIS
            : 'A entrada saiu da lista, e a decisão que estava aberta foi fechada.')}
      </Alerta>
      <Alerta variante="ok">{decidida && DECISAO_FEITA[decidida]}</Alerta>
      <ul className="lista-limpa">
        {itens.map((item) => (
          <li key={item.id} className="ds-cartao">
            <LinhaDeItem
              tag="div"
              icone="baixo"
              titulo={<strong>{item.origem}</strong>}
              detalhe={`${item.categoria_nome} · ${dataCurta(item.data)}`}
              valor={reais(item.valor)}
              acao={
                <SeloDeSituacao tom={tomDaSituacao(item.situacao)}>
                  {SITUACAO_DA_ENTRADA[item.situacao] ?? item.situacao}
                </SeloDeSituacao>
              }
            />
            {item.evidencia_texto && <p>{item.evidencia_texto}</p>}
            {item.comprovante_disponivel && (
              <p>
                <a
                  href={urlComprovanteEntrada(item.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir comprovante
                </a>
              </p>
            )}
            {(item.acoes.length > 0) && (
              <div className="grupo-opcoes">
                {item.acoes.includes('validar') && (
                  <Botao
                    type="button"
                    variante="primario"
                    tamanho="pequeno"
                    onClick={() => abrirDecisao(item.id, 'validar')}
                  >
                    Validar
                  </Botao>
                )}
                {item.acoes.includes('rejeitar') && (
                  <Botao
                    type="button"
                    variante="perigo"
                    tamanho="pequeno"
                    onClick={() => abrirDecisao(item.id, 'rejeitar')}
                  >
                    Rejeitar
                  </Botao>
                )}
                {item.acoes.includes('estornar') && (
                  <Botao
                    type="button"
                    variante="perigo"
                    tamanho="pequeno"
                    onClick={() => abrirDecisao(item.id, 'estornar')}
                  >
                    Estornar
                  </Botao>
                )}
              </div>
            )}
            {item.saida_id && (
              <p>
                Devolução vinculada à <Link to={`/saidas/${item.saida_id}`}>saída</Link>
              </p>
            )}
            {item.estorno && <BlocoEstorno estorno={item.estorno} />}
            {decidindo?.id === item.id && !decisaoCaiu && (
              <FormularioDecisaoEntrada
                key={`${item.id}-${decidindo.acao}`}
                entradaId={item.id}
                acao={decidindo.acao}
                avisos={descarte.avisos}
                aoFechar={() => descarte.antesDeDescartar(() => definirDecidindo(null))}
                aoFicarSemResposta={(falha) => {
                  definirDecidindo({ ...decidindo, falha })
                  void atualizarItem(item.id)
                }}
                aoConcluir={() => {
                  descarte.terminou()
                  definirDecidida(decidindo.acao)
                  definirDecidindo(null)
                  definirRecarga((r) => r + 1)
                }}
              />
            )}
          </li>
        ))}
      </ul>

      <MaisDaLista
        temMais={temMais}
        carregando={carregando}
        falha={falha}
        aoCarregar={carregarSeguinte}
      />

      {descarte.dialogo}
      {podeRegistrar && (
        <Cartao>
          <form aria-label="Registrar entrada" onSubmit={enviar} onChange={protecao.aoPreencher}>
            <h2 className="ds-cartao-titulo">Registrar entrada</h2>
            <Selecao
              rotulo="Categoria"
              value={categoriaId}
              aoMudar={definirCategoriaId}
              erros={campos.categoria_id}
            >
              <option value="">Escolha a categoria</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Selecao>
            <Campo
              rotulo="Valor (R$)"
              placeholder="0,00"
              inputMode="decimal"
              value={valor}
              aoMudar={definirValor}
              erros={campos.valor}
            />
            <CampoDeData
              rotulo="Data"
              max={hoje()}
              value={data}
              aoMudar={definirData}
              erros={campos.data}
            />
            <Campo
              rotulo="Origem"
              explicacao="origem"
              value={origem}
              aoMudar={definirOrigem}
              erros={campos.origem}
            />
            <Campo
              rotulo="Explicação por escrito"
              explicacao="evidencia"
              value={evidencia}
              aoMudar={definirEvidencia}
              erros={campos.evidencia_texto}
            />
            <div className="campo">
              <label htmlFor={fileId}>Comprovante (opcional)</label>
              <input
                key={campoDeArquivo}
                id={fileId}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(e) => definirComprovante(e.target.files?.[0] ?? null)}
              />
            </div>
            <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
            <div>
              <Botao type="submit" variante="primario" disabled={enviando}>
                Registrar entrada
              </Botao>
            </div>
            <Alerta variante="ok">{registrada ? 'Entrada registrada.' : null}</Alerta>
          </form>
        </Cartao>
      )}
    </Pagina>
  )
}
