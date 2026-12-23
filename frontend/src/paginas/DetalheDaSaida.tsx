import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { aprovacoes } from '../api/aprovacoes'
import { ApiError } from '../api/client'
import {
  TIPO_DECISAO_FINANCEIRO,
  financeiro,
  urlComprovanteEntrada,
  urlComprovanteEnvioSaida,
  urlComprovantePrestacaoSaida,
  urlCotacao,
  type AcaoSaida,
  type HistoricoFinanceiro,
  type ReferenciasGastos,
  type SaidaDetalhe,
} from '../api/financeiro'
import { Alerta, Campo, Pagina, Selecao } from '../componentes'
import { dataCurta, dataEHora, reais, valorParaApi } from '../formatos'
import {
  SITUACAO_DA_ENTRADA,
  SITUACAO_DA_PRESTACAO,
  SITUACAO_DA_SAIDA,
  SITUACAO_DO_COMPLEMENTO,
  errosPorCampo,
  mensagemDoErro,
  rotuloDaAcaoFinanceira,
} from '../mensagens'
import { useSessao } from '../sessao'
import { Botao, Cartao, EstadoVazio, ListaDeDetalhes, SeloDeSituacao, type VarianteDeBotao } from '../ui'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useMotivosPorTipo } from '../useFinanceiro'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { AreaDeTexto, SeletorDeMotivo } from './apoioFinanceiro'
import { BlocoEstorno, ListaDeItensEditavel, type ItemEditavel } from './apoioSaidas'

const ROTULO_ACAO_SAIDA: Record<AcaoSaida, string> = {
  enviar_recurso: 'Enviar recurso',
  prestar_contas: 'Prestar contas',
  devolver_prestacao: 'Devolver prestação',
  devolver_sobra: 'Devolver sobra',
  pedir_complemento: 'Pedir complemento',
  liquidar: 'Liquidar',
  estornar: 'Estornar',
}

const VARIANTE_ACAO_SAIDA: Record<AcaoSaida, VarianteDeBotao> = {
  prestar_contas: 'primario',
  liquidar: 'primario',
  devolver_prestacao: 'perigo',
  estornar: 'perigo',
  enviar_recurso: 'secundario',
  devolver_sobra: 'secundario',
  pedir_complemento: 'secundario',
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

/** Como terminou uma ação cujo formulário já não estava na tela: o texto diz de qual ação é. */
interface AvisoDaAcao {
  vez: number
  texto: string
  variante: 'ok' | 'erro'
}

const semResposta = (falha: unknown) =>
  falha instanceof ApiError && (falha.code === 'NETWORK_ERROR' || falha.code === 'ENVIO_SEM_RESPOSTA')

/**
 * Sem o formulário, a chave do envio se foi: repetir pode gravar outro. Por isso a queda não diz que a ação
 * falhou nem que é seguro tentar de novo.
 */
function textoDaFalha(acao: string, falha: unknown): string {
  return semResposta(falha)
    ? `A ação "${acao}" ficou sem resposta e pode ter sido gravada. Confira a situação antes de repetir.`
    : `A ação "${acao}" não foi concluída. ${mensagemDoErro(falha)}`
}

function FormularioAcaoSaida({
  acao,
  detalhe,
  aoConcluir,
  aoFalharForaDaTela,
  aoFechar,
}: {
  acao: AcaoSaida
  detalhe: SaidaDetalhe
  aoConcluir: (naTela: boolean) => void
  aoFalharForaDaTela: (falha: unknown) => void
  aoFechar: () => void
}) {
  const motivos = useMotivosPorTipo(TIPO_DECISAO_FINANCEIRO[acao] ?? null)
  const fileId = useId()
  const complementoAprovado = detalhe.complementos.find((c) => c.situacao === 'APROVADO' && !c.envio_id)

  const [valor, definirValor] = useState('')
  const [descricao, definirDescricao] = useState('')
  const [data, definirData] = useState('')
  const [complementoId, definirComplementoId] = useState(complementoAprovado?.id ?? '')
  const [comprovante, definirComprovante] = useState<File | null>(null)
  const [motivoId, definirMotivoId] = useState('')
  const [texto, definirTexto] = useState('')
  const [itens, definirItens] = useState<ItemEditavel[]>([{ chave: 1, descricao: '', valor: '' }])
  const [refs, definirRefs] = useState<ReferenciasGastos | null>(null)
  const [aprovadorId, definirAprovadorId] = useState('')
  const { enviando, travar } = useTravaDeEnvio()
  const [erro, definirErro] = useState<unknown>(null)
  const chave = useChaveDeEnvio()
  const campos = errosPorCampo(erro)
  const pedindoComplemento = acao === 'pedir_complemento'
  // Se a pessoa já fechou este formulário ou abriu outro, quem conta como o envio terminou é o quadro das ações.
  const naTela = useRef(true)
  useEffect(() => {
    naTela.current = true
    return () => {
      naTela.current = false
    }
  }, [])

  useEffect(() => {
    if (!pedindoComplemento) return
    let vivo = true
    financeiro
      .referenciasGastos()
      .then((dados) => vivo && definirRefs(dados))
      .catch((falha) => vivo && definirErro(falha))
    return () => {
      vivo = false
    }
  }, [pedindoComplemento])

  async function executar() {
    if (acao === 'enviar_recurso' && !comprovante) {
      definirErro(new Error('Anexe o comprovante do envio.'))
      return
    }
    definirErro(null)
    try {
      switch (acao) {
        case 'enviar_recurso':
          await financeiro.enviarRecursoSaida(detalhe.id, {
            valor: valorParaApi(valor),
            complemento_id: complementoId || null,
            comprovante: comprovante as File,
          })
          break
        case 'prestar_contas':
          await financeiro.prestarContas(detalhe.id, {
            valor: valorParaApi(valor),
            descricao,
            comprovante,
          })
          break
        case 'devolver_prestacao':
          await financeiro.devolverPrestacao(detalhe.id, { motivo_id: motivoId, texto })
          break
        case 'devolver_sobra':
          await financeiro.devolverSobra(chave, detalhe.id, {
            valor: valorParaApi(valor),
            data: data || undefined,
            evidencia_texto: descricao,
            comprovante,
          })
          break
        case 'pedir_complemento':
          await financeiro.pedirComplemento(chave, detalhe.id, {
            itens: itens.map((it) => ({ descricao: it.descricao, valor: valorParaApi(it.valor) })),
            descricao,
            ...(refs?.precisa_indicar_aprovador ? { aprovador_indicado_id: aprovadorId } : {}),
          })
          break
        case 'liquidar':
          await financeiro.liquidarSaida(detalhe.id, texto)
          break
        case 'estornar':
          await financeiro.estornarSaida(detalhe.id, { motivo_id: motivoId, justificativa: texto })
          break
      }
      aoConcluir(naTela.current)
    } catch (falha) {
      if (naTela.current) definirErro(falha)
      else aoFalharForaDaTela(falha)
    }
  }

  function confirmar(evento: FormEvent) {
    evento.preventDefault()
    void travar(executar)
  }

  return (
    <form aria-label={ROTULO_ACAO_SAIDA[acao]} onSubmit={confirmar}>
      <h3>{ROTULO_ACAO_SAIDA[acao]}</h3>

      {acao === 'enviar_recurso' && (
        <>
          <Campo
            rotulo="Valor enviado (R$)"
            inputMode="decimal"
            placeholder="0.00"
            value={valor}
            aoMudar={definirValor}
            erros={campos.valor}
          />
          {complementoAprovado && (
            <Selecao rotulo="Complemento" value={complementoId} aoMudar={definirComplementoId}>
              <option value={complementoAprovado.id}>
                Complemento aprovado ({reais(complementoAprovado.valor)})
              </option>
            </Selecao>
          )}
          <div className="campo">
            <label htmlFor={fileId}>Comprovante do envio (obrigatório)</label>
            <input
              id={fileId}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => definirComprovante(e.target.files?.[0] ?? null)}
            />
          </div>
        </>
      )}

      {acao === 'prestar_contas' && (
        <>
          <Campo
            rotulo="Total gasto (R$)"
            inputMode="decimal"
            placeholder="0.00"
            value={valor}
            aoMudar={definirValor}
            erros={campos.valor}
          />
          <AreaDeTexto
            rotulo="Descrição / justificativa"
            valor={descricao}
            aoMudar={definirDescricao}
            erros={campos.descricao}
          />
          <div className="campo">
            <label htmlFor={fileId}>Comprovante (opcional)</label>
            <input
              id={fileId}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => definirComprovante(e.target.files?.[0] ?? null)}
            />
          </div>
        </>
      )}

      {(acao === 'devolver_prestacao' || acao === 'estornar') && (
        <>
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
        </>
      )}

      {acao === 'devolver_sobra' && (
        <>
          <Campo
            rotulo="Valor devolvido (R$)"
            inputMode="decimal"
            placeholder="0.00"
            value={valor}
            aoMudar={definirValor}
            erros={campos.valor}
          />
          <Campo
            rotulo="Data (opcional)"
            type="date"
            value={data}
            aoMudar={definirData}
            erros={campos.data}
          />
          <AreaDeTexto
            rotulo="Evidência em texto"
            valor={descricao}
            aoMudar={definirDescricao}
            erros={campos.evidencia_texto}
          />
          <div className="campo">
            <label htmlFor={fileId}>Comprovante (opcional)</label>
            <input
              id={fileId}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => definirComprovante(e.target.files?.[0] ?? null)}
            />
          </div>
        </>
      )}

      {acao === 'pedir_complemento' && (
        <>
          <AreaDeTexto
            rotulo="Descrição do complemento (opcional)"
            valor={descricao}
            aoMudar={definirDescricao}
            erros={campos.descricao}
          />
          <ListaDeItensEditavel
            itens={itens}
            aoMudar={definirItens}
            erros={campos.itens}
            erro={erro}
          />
          {refs?.precisa_indicar_aprovador && (
            <Selecao rotulo="Aprovador indicado" value={aprovadorId} aoMudar={definirAprovadorId} required>
              <option value="">Escolha quem vai decidir</option>
              {refs.aprovadores_elegiveis.map((pessoa) => (
                <option key={pessoa.id} value={pessoa.id}>
                  {pessoa.nome}
                </option>
              ))}
            </Selecao>
          )}
        </>
      )}

      {acao === 'liquidar' && (
        <AreaDeTexto
          rotulo="Justificativa (obrigatória se houver excesso sem reembolso)"
          valor={texto}
          aoMudar={definirTexto}
          erros={campos.justificativa}
        />
      )}

      <Alerta>
        {erro instanceof Error && !(erro instanceof Object && 'code' in erro)
          ? erro.message
          : erro
            ? mensagemDoErro(erro)
            : null}
      </Alerta>
      <div className="grupo-opcoes">
        <Botao
          type="submit"
          variante={VARIANTE_ACAO_SAIDA[acao] === 'perigo' ? 'perigo' : 'primario'}
          disabled={enviando || (pedindoComplemento && !refs)}
        >
          Confirmar
        </Botao>
        <Botao type="button" variante="secundario" onClick={aoFechar}>
          Fechar
        </Botao>
      </div>
    </form>
  )
}

/** Detalhe operacional completo de uma saída financeira e todas as ações permitidas (CA-06 a CA-33). */
export function DetalheDaSaida() {
  const { id = '' } = useParams()
  const { usuario } = useSessao()
  const [detalhe, definirDetalhe] = useState<SaidaDetalhe | null>(null)
  const [historico, definirHistorico] = useState<HistoricoFinanceiro[]>([])
  // `vez` distingue cada abertura: a mesma ação reaberta é outro formulário.
  const [acaoAberta, definirAcaoAberta] = useState<{ acao: AcaoSaida; vez: number } | null>(null)
  const [avisos, definirAvisos] = useState<AvisoDaAcao[]>([])
  const ultimaVez = useRef(0)
  const [cancelandoPreEnvio, definirCancelandoPreEnvio] = useState(false)
  const [motivoCancelamento, definirMotivoCancelamento] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const [recarga, definirRecarga] = useState(0)

  useEffect(() => {
    let vivo = true
    Promise.all([financeiro.detalheSaida(id), financeiro.historicoSaida(id)])
      .then(([enc, hist]) => {
        if (!vivo) return
        definirDetalhe(enc)
        definirHistorico(hist)
        definirErro(null)
      })
      .catch((falha) => vivo && definirErro(falha))
    return () => {
      vivo = false
    }
  }, [id, recarga])

  function abrir(acao: AcaoSaida) {
    if (acaoAberta?.acao === acao) return
    ultimaVez.current += 1
    definirAcaoAberta({ acao, vez: ultimaVez.current })
    definirAvisos([])
  }

  function avisar(vez: number, texto: string, variante: AvisoDaAcao['variante']) {
    definirAvisos((atuais) => [...atuais, { vez, texto, variante }])
  }

  async function cancelarPreEnvio(evento: FormEvent) {
    evento.preventDefault()
    if (!detalhe) return
    definirErro(null)
    try {
      await aprovacoes.executar(detalhe.solicitacao_id, 'cancelar', { motivo: motivoCancelamento })
      definirCancelandoPreEnvio(false)
      definirMotivoCancelamento('')
      definirRecarga((r) => r + 1)
    } catch (falha) {
      definirErro(falha)
    }
  }

  if (!detalhe) {
    return (
      <Pagina titulo="Saída">
        <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
        {!erro && <p>Carregando…</p>}
      </Pagina>
    )
  }

  const podeCancelarPreEnvio =
    detalhe.situacao === 'AGUARDANDO_ENVIO' &&
    detalhe.envios.length === 0 &&
    usuario?.id === detalhe.solicitante.id

  return (
    <Pagina titulo={detalhe.descricao} acoes={<Link to="/saidas">Voltar às saídas</Link>}>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>

      <Cartao>
        <ListaDeDetalhes
          itens={[
            {
              rotulo: 'Situação',
              valor: (
                <div className="grupo-opcoes">
                  <SeloDeSituacao tom={tomDaSaida(detalhe.situacao)}>
                    {SITUACAO_DA_SAIDA[detalhe.situacao] ?? detalhe.situacao}
                  </SeloDeSituacao>
                  {detalhe.em_atraso && <SeloDeSituacao tom="aviso">(Em atraso)</SeloDeSituacao>}
                </div>
              ),
            },
            { rotulo: 'Solicitante', valor: detalhe.solicitante.nome },
            { rotulo: 'Categoria', valor: detalhe.categoria_nome },
            { rotulo: 'Setor', valor: detalhe.setor_nome },
            { rotulo: 'Valor aprovado total', valor: reais(detalhe.valor_aprovado_total) },
            { rotulo: 'Total enviado', valor: reais(detalhe.total_enviado) },
            { rotulo: 'Total gasto informado', valor: reais(detalhe.total_gasto) },
            { rotulo: 'Devoluções validadas', valor: reais(detalhe.total_devolvido_validado) },
            { rotulo: 'Valor não reembolsado', valor: reais(detalhe.valor_nao_reembolsado) },
            {
              rotulo: 'Solicitação',
              valor: <Link to={`/solicitacoes/${detalhe.solicitacao_id}`}>Ver solicitação no motor</Link>,
            },
            {
              rotulo: 'Cotação',
              valor: detalhe.cotacao?.disponivel ? (
                <a href={urlCotacao(detalhe.cotacao.id)} target="_blank" rel="noopener noreferrer">
                  Abrir cotação ({detalhe.cotacao.nome})
                </a>
              ) : null,
              oculto: !detalhe.cotacao?.disponivel,
            },
          ]}
        />
      </Cartao>

      {(detalhe.acoes.length > 0 || podeCancelarPreEnvio || acaoAberta || avisos.length > 0) && (
        <Cartao aria-label="Ações da saída" titulo="Ações">
          {avisos.map((aviso) => (
            <Alerta key={aviso.vez} variante={aviso.variante}>
              {aviso.texto}
            </Alerta>
          ))}
          <div className="grupo-opcoes">
            {detalhe.acoes.map((acao) => (
              <Botao
                key={acao}
                type="button"
                variante={VARIANTE_ACAO_SAIDA[acao]}
                onClick={() => abrir(acao)}
              >
                {ROTULO_ACAO_SAIDA[acao]}
              </Botao>
            ))}
            {podeCancelarPreEnvio && (
              <Botao
                type="button"
                variante="perigo"
                onClick={() => definirCancelandoPreEnvio(true)}
              >
                Cancelar solicitação
              </Botao>
            )}
          </div>
          {acaoAberta && (
            <FormularioAcaoSaida
              key={acaoAberta.vez}
              acao={acaoAberta.acao}
              detalhe={detalhe}
              aoFechar={() => definirAcaoAberta(null)}
              aoConcluir={(naTela) => {
                definirAcaoAberta((atual) => (atual?.vez === acaoAberta.vez ? null : atual))
                if (!naTela) {
                  avisar(acaoAberta.vez, `A ação "${ROTULO_ACAO_SAIDA[acaoAberta.acao]}" foi concluída.`, 'ok')
                }
                definirRecarga((r) => r + 1)
              }}
              aoFalharForaDaTela={(falha) => {
                avisar(acaoAberta.vez, textoDaFalha(ROTULO_ACAO_SAIDA[acaoAberta.acao], falha), 'erro')
                if (semResposta(falha)) definirRecarga((r) => r + 1)
              }}
            />
          )}
          {cancelandoPreEnvio && (
            <form aria-label="Cancelar solicitação" onSubmit={(e) => void cancelarPreEnvio(e)}>
              <h3>Cancelar solicitação</h3>
              <AreaDeTexto
                rotulo="Motivo do cancelamento"
                valor={motivoCancelamento}
                aoMudar={definirMotivoCancelamento}
              />
              <div className="grupo-opcoes">
                <Botao type="submit" variante="perigo">
                  Confirmar
                </Botao>
                <Botao type="button" variante="secundario" onClick={() => definirCancelandoPreEnvio(false)}>
                  Fechar
                </Botao>
              </div>
            </form>
          )}
        </Cartao>
      )}

      {detalhe.estorno && <BlocoEstorno estorno={detalhe.estorno} />}

      <Cartao aria-label="Envios realizados" titulo="Envios realizados">
        {detalhe.envios.length === 0 ? (
          <EstadoVazio>Nenhum envio registrado.</EstadoVazio>
        ) : (
          <ul className="lista-limpa">
            {detalhe.envios.map((e) => (
              <li key={e.id} className="lista-item-linha">
                <span>
                  {reais(e.valor)} por {e.enviado_por.nome} em {dataEHora.format(new Date(e.enviado_em))}
                </span>
                {e.comprovante_disponivel && (
                  <a
                    href={urlComprovanteEnvioSaida(detalhe.id, e.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Comprovante do envio ({e.comprovante_nome})
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <Cartao aria-label="Prestações de contas" titulo="Prestações de contas">
        {detalhe.prestacoes.length === 0 ? (
          <EstadoVazio>Nenhuma prestação registrada.</EstadoVazio>
        ) : (
          <ul className="lista-limpa">
            {detalhe.prestacoes.map((p) => (
              <li key={p.id} className="lista-item-linha">
                <div>
                  <span>
                    {reais(p.valor)} — {SITUACAO_DA_PRESTACAO[p.situacao] ?? p.situacao} — {p.descricao}
                  </span>
                  {p.motivo_devolucao_texto && (
                    <p className="lista-item-meta">
                      Devolvida: {p.motivo_devolucao_texto} {p.texto_devolucao}
                    </p>
                  )}
                </div>
                {p.comprovante_disponivel && (
                  <a
                    href={urlComprovantePrestacaoSaida(detalhe.id, p.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Comprovante da prestação ({p.comprovante_nome})
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      {detalhe.devolucoes.length > 0 && (
        <Cartao aria-label="Devoluções vinculadas" titulo="Devoluções vinculadas">
          <ul className="lista-limpa">
            {detalhe.devolucoes.map((d) => (
              <li key={d.id} className="lista-item-linha">
                <span>
                  {reais(d.valor)} em {dataCurta(d.data)} — {SITUACAO_DA_ENTRADA[d.situacao] ?? d.situacao}
                </span>
                <div className="grupo-opcoes">
                  {d.comprovante_disponivel && (
                    <a href={urlComprovanteEntrada(d.id)} target="_blank" rel="noopener noreferrer">
                      Abrir comprovante
                    </a>
                  )}
                  {d.situacao === 'EM_VALIDACAO' && <Link to="/entradas">Validar nas entradas</Link>}
                </div>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {detalhe.complementos.length > 0 && (
        <Cartao aria-label="Complementos" titulo="Complementos solicitados">
          <ul className="lista-limpa">
            {detalhe.complementos.map((c) => (
              <li key={c.id} className="lista-item-linha">
                <span>
                  {reais(c.valor)} — {SITUACAO_DO_COMPLEMENTO[c.situacao] ?? c.situacao}
                </span>
                <Link to={`/solicitacoes/${c.solicitacao_id}`}>Ver solicitação</Link>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      <Cartao aria-label="Histórico" titulo="Histórico">
        <ul className="lista-limpa">
          {historico.map((h) => (
            <li key={`${h.acao}-${h.criado_em}`} className="lista-item-linha">
              <span>
                {rotuloDaAcaoFinanceira(h.acao)} — {h.ator?.nome ?? 'Sistema'}{' '}
                {h.justificativa ? `: ${h.justificativa} ` : ''}
              </span>
              <span className="lista-item-meta">({dataEHora.format(new Date(h.criado_em))})</span>
            </li>
          ))}
        </ul>
      </Cartao>
    </Pagina>
  )
}
