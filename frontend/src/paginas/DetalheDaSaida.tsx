import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { aprovacoes } from '../api/aprovacoes'
import type { GuardadorDeChave } from '../api/chaveDeEnvio'
import {
  TIPO_DECISAO_FINANCEIRO,
  financeiro,
  urlComprovanteEntrada,
  urlComprovanteEnvioSaida,
  urlComprovantePrestacaoSaida,
  urlCotacao,
  type AcaoSaida,
  type SaidaDetalhe,
} from '../api/financeiro'
import { CampoDeData } from '../CampoDeData'
import { Alerta, Campo, CargaDoItem, Pagina, Selecao } from '../componentes'
import { FalhaDasOpcoes } from '../FalhaDasOpcoes'
import type { NomeDaExplicacao } from '../explicacoes'
import { dataCurta, dataEHora, hoje, reais, sobra, valorParaApi } from '../formatos'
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
import { tomDaSituacao } from '../situacoes'
import {
  Botao,
  Cartao,
  ComInformacao,
  Destaque,
  EstadoVazio,
  ListaDeDetalhes,
  Medida,
  SeloDeSituacao,
  type VarianteDeBotao,
} from '../ui'
import {
  falhaDaAcao,
  ficouSemResposta,
  leuOutro,
  podeJaTerSidoFeita,
  useAcaoAberta,
  useNaTela,
} from '../useAcaoAberta'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useDetalhe } from '../useDetalhe'
import { useMotivosPorTipo } from '../useFinanceiro'
import { useOpcoes } from '../useOpcoes'
import type { AvisosDoFormulario } from '../useDescarte'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { AreaDeTexto, SeletorDeMotivo } from './apoioFinanceiro'
import { BlocoEstorno, ListaDeItensEditavel, type ItemEditavel } from './apoioSaidas'

/** As ações que a API lista para a saída, mais o cancelamento da solicitação, que é rota das aprovações. */
type AcaoDoQuadro = AcaoSaida | 'cancelar_solicitacao'

const ACAO_NAO_VALE_MAIS =
  'Esta saída mudou depois que você a abriu, e esta ação não vale mais. Veja a situação atual.'

const ROTULO_ACAO_SAIDA: Record<AcaoDoQuadro, string> = {
  enviar_recurso: 'Enviar recurso',
  prestar_contas: 'Prestar contas',
  devolver_prestacao: 'Devolver prestação',
  devolver_sobra: 'Devolver sobra',
  pedir_complemento: 'Pedir complemento',
  liquidar: 'Liquidar',
  estornar: 'Estornar',
  cancelar_solicitacao: 'Cancelar solicitação',
}

const EXPLICACAO_DA_ACAO: Partial<Record<AcaoDoQuadro, NomeDaExplicacao>> = {
  prestar_contas: 'prestacaoDeContas',
  devolver_sobra: 'sobra',
  pedir_complemento: 'complemento',
  liquidar: 'liquidar',
  estornar: 'estornarGasto',
}

const VARIANTE_ACAO_SAIDA: Record<AcaoDoQuadro, VarianteDeBotao> = {
  prestar_contas: 'primario',
  liquidar: 'primario',
  devolver_prestacao: 'perigo',
  estornar: 'perigo',
  cancelar_solicitacao: 'perigo',
  enviar_recurso: 'secundario',
  devolver_sobra: 'secundario',
  pedir_complemento: 'secundario',
}

/** Sai da tela quando a API diz que a pessoa não pode validar esta entrada. Sem resposta, fica. */
function LinkParaValidar({ entradaId }: { entradaId: string }) {
  const [podeValidar, definirPodeValidar] = useState(true)

  useEffect(() => {
    let vivo = true
    financeiro
      .entrada(entradaId)
      .then((entrada) => vivo && definirPodeValidar(entrada.acoes.includes('validar')))
      .catch(() => undefined)
    return () => {
      vivo = false
    }
  }, [entradaId])

  if (!podeValidar) return null
  return <Link to={`/entradas?entrada=${entradaId}`}>Validar nas entradas</Link>
}

function FormularioAcaoSaida({
  acao,
  detalhe,
  chave,
  recarregar,
  aoConcluir,
  aoLerOutro,
  aoFicarSemResposta,
  aoFalharForaDaTela,
  aoFechar,
  avisos,
}: {
  avisos: AvisosDoFormulario
  acao: AcaoDoQuadro
  detalhe: SaidaDetalhe
  chave: GuardadorDeChave
  aoConcluir: (naTela: boolean) => void
  recarregar: () => Promise<unknown>
  aoLerOutro: (falha: unknown) => void
  aoFicarSemResposta: (falha: unknown) => void
  aoFalharForaDaTela: (falha: unknown) => void
  aoFechar: () => void
}) {
  const motivos = useMotivosPorTipo(TIPO_DECISAO_FINANCEIRO[acao] ?? null)
  const fileId = useId()
  const { usuario } = useSessao()
  // A que estava na tela ao abrir o formulário, e fica: a recarga por trás dele não troca o que se decide.
  const [prestacaoLida] = useState(() => detalhe.prestacoes.find((p) => p.situacao === 'VIGENTE')?.id)
  const complementoAprovado = detalhe.complementos.find((c) => c.situacao === 'APROVADO' && !c.envio_id)

  const [valor, definirValor] = useState('')
  const [descricao, definirDescricao] = useState('')
  const [data, definirData] = useState('')
  const [complementoId, definirComplementoId] = useState(complementoAprovado?.id ?? '')
  const [comprovante, definirComprovante] = useState<File | null>(null)
  const [motivoId, definirMotivoId] = useState('')
  const [texto, definirTexto] = useState('')
  const [itens, definirItens] = useState<ItemEditavel[]>([{ chave: 1, descricao: '', valor: '' }])
  const [aprovadorId, definirAprovadorId] = useState('')
  const { enviando, travar } = useTravaDeEnvio()
  const { aoEnviar } = avisos
  useEffect(() => aoEnviar(enviando), [aoEnviar, enviando])
  const [erro, definirErro] = useState<unknown>(null)
  const campos = errosPorCampo(erro)
  const pedindoComplemento = acao === 'pedir_complemento'
  const naTela = useNaTela()
  // O gasto que não aconteceu: o recurso volta inteiro, e só o motivo por escrito o explica.
  const gastoZero = acao === 'prestar_contas' && /^0+(\.0+)?$/.test(valorParaApi(valor))
  const pelaOutraPessoa = usuario?.id !== detalhe.solicitante.id

  const listas = useOpcoes(pedindoComplemento ? financeiro.referenciasGastos : null)
  const refs = listas.dados

  async function executar() {
    if (acao === 'enviar_recurso' && !comprovante) {
      definirErro(new Error('Anexe o comprovante do envio.'))
      return
    }
    if (gastoZero && !descricao.trim()) {
      definirErro(new Error('Explique por que o gasto não aconteceu.'))
      return
    }
    definirErro(null)
    aoFicarSemResposta(null)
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
          await financeiro.devolverPrestacao(detalhe.id, {
            prestacao_id: prestacaoLida,
            motivo_id: motivoId,
            texto,
          })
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
          await financeiro.liquidarSaida(detalhe.id, { prestacao_id: prestacaoLida, justificativa: texto })
          break
        case 'estornar':
          await financeiro.estornarSaida(detalhe.id, { motivo_id: motivoId, justificativa: texto })
          break
        case 'cancelar_solicitacao':
          await aprovacoes.executar(detalhe.solicitacao_id, 'cancelar', { motivo: texto })
          break
      }
      aoConcluir(naTela.current)
    } catch (motivo) {
      const falha = falhaDaAcao(motivo)
      if (!naTela.current) {
        aoFalharForaDaTela(falha)
        return
      }
      if (leuOutro(falha)) {
        aoLerOutro(falha)
        return
      }
      definirErro(falha)
      if (ficouSemResposta(falha)) aoFicarSemResposta(falha)
      if (podeJaTerSidoFeita(falha)) void recarregar()
    }
  }

  function confirmar(evento: FormEvent) {
    evento.preventDefault()
    void travar(executar)
  }

  return (
    <form aria-label={ROTULO_ACAO_SAIDA[acao]} onSubmit={confirmar} onChange={avisos.aoPreencher}>
      <ComInformacao sobre={EXPLICACAO_DA_ACAO[acao]}>
        <h3>{ROTULO_ACAO_SAIDA[acao]}</h3>
      </ComInformacao>

      {acao === 'enviar_recurso' && (
        <>
          <Campo
            rotulo="Valor enviado (R$)"
            inputMode="decimal"
            placeholder="0,00"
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
          {pelaOutraPessoa && (
            <p className="ajuda">
              Você presta contas no lugar de {detalhe.solicitante.nome}. Outra pessoa confere e liquida.
            </p>
          )}
          <Campo
            rotulo="Total gasto (R$)"
            dica="Se o gasto não aconteceu, informe zero."
            inputMode="decimal"
            placeholder="0,00"
            value={valor}
            aoMudar={definirValor}
            erros={campos.valor}
          />
          <AreaDeTexto
            rotulo={gastoZero ? 'Por que o gasto não aconteceu' : 'Descrição / justificativa'}
            explicacao={gastoZero ? undefined : 'evidencia'}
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
          {pelaOutraPessoa && (
            <p className="ajuda">Você devolve a sobra no lugar de {detalhe.solicitante.nome}.</p>
          )}
          <Campo
            rotulo="Valor devolvido (R$)"
            inputMode="decimal"
            placeholder="0,00"
            value={valor}
            aoMudar={definirValor}
            erros={campos.valor}
          />
          <CampoDeData
            rotulo="Data (opcional)"
            max={hoje()}
            value={data}
            aoMudar={definirData}
            erros={campos.data}
          />
          <AreaDeTexto
            rotulo="Explicação por escrito"
            explicacao="evidencia"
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
            mexeu={avisos.mexeu}
            erros={campos.itens}
            erro={erro}
          />
          <FalhaDasOpcoes opcoes={listas} />
          {refs?.precisa_indicar_aprovador && (
            <Selecao
              rotulo="Aprovador indicado"
              explicacao="aprovadorIndicado"
              value={aprovadorId}
              aoMudar={definirAprovadorId}
              required
            >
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

      {acao === 'cancelar_solicitacao' && (
        <AreaDeTexto
          rotulo="Motivo do cancelamento"
          valor={texto}
          aoMudar={definirTexto}
          erros={campos.motivo}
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

const buscarSaida = async (id: string) => {
  const [detalhe, historico] = await Promise.all([financeiro.detalheSaida(id), financeiro.historicoSaida(id)])
  return { detalhe, historico }
}

/** Detalhe operacional completo de uma saída financeira e todas as ações permitidas. */
export function DetalheDaSaida() {
  const { id = '' } = useParams()
  const { usuario } = useSessao()
  const { dados, erro, recarregar: buscarDetalhe, tentarDeNovo } = useDetalhe(id, buscarSaida)
  const podeCancelarPreEnvio =
    dados?.detalhe.situacao === 'AGUARDANDO_ENVIO' &&
    dados.detalhe.envios.length === 0 &&
    usuario?.id === dados.detalhe.solicitante.id
  const acoes: AcaoDoQuadro[] | null =
    dados && [...dados.detalhe.acoes, ...(podeCancelarPreEnvio ? ['cancelar_solicitacao' as const] : [])]
  const {
    aberta,
    avisos,
    abrir,
    fechar,
    concluir,
    falharForaDaTela,
    fecharDesatualizada,
    recarregar,
    doFormulario,
    dialogo,
    ficarSemResposta,
  } = useAcaoAberta(
    ROTULO_ACAO_SAIDA,
    buscarDetalhe,
    acoes,
    ACAO_NAO_VALE_MAIS,
  )
  // Ficam na página, e não no formulário: fechá-lo sem resposta não pode perder a chave. São duas porque o
  // sucesso de uma ação solta as chaves do guardador dela, e a outra pode ainda estar sem resposta.
  const chaveDaDevolucao = useChaveDeEnvio()
  const chaveDoComplemento = useChaveDeEnvio()

  if (!dados) {
    return (
      <Pagina titulo="Saída" voltar={{ para: '/saidas', texto: 'Voltar às saídas' }}>
        <CargaDoItem falha={erro} aoTentar={tentarDeNovo} />
      </Pagina>
    )
  }

  const { detalhe, historico } = dados
  // A conferência só fecha com a sobra devolvida.
  const falta =
    detalhe.situacao === 'EM_CONFERENCIA' && detalhe.total_gasto !== null
      ? sobra(detalhe.total_enviado, [
          detalhe.total_gasto,
          detalhe.total_devolvido_validado,
          detalhe.total_devolvido_pendente,
        ])
      : null

  return (
    <Pagina titulo={detalhe.descricao} voltar={{ para: '/saidas', texto: 'Voltar às saídas' }}>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>

      <Destaque
        rotulo="Valor aprovado total"
        valor={reais(detalhe.valor_aprovado_total)}
        selos={
          <div className="grupo-opcoes">
            <SeloDeSituacao tom={tomDaSituacao(detalhe.situacao)}>
              {SITUACAO_DA_SAIDA[detalhe.situacao] ?? detalhe.situacao}
            </SeloDeSituacao>
            {detalhe.em_atraso && <SeloDeSituacao tom="erro">(Em atraso)</SeloDeSituacao>}
          </div>
        }
      >
        <dl className="ds-destaque-medidas">
          <Medida rotulo="Total enviado" valor={reais(detalhe.total_enviado)} />
          <Medida rotulo="Total gasto informado" valor={reais(detalhe.total_gasto)} />
          <Medida rotulo="Solicitante" valor={detalhe.solicitante.nome} />
        </dl>
      </Destaque>
      {falta && <Alerta variante="aviso">Falta devolver {reais(falta)}.</Alerta>}

      <Cartao titulo="Dados da saída">
        <ListaDeDetalhes
          itens={[
            { rotulo: 'Categoria', valor: detalhe.categoria_nome },
            { rotulo: 'Setor', valor: detalhe.setor_nome },
            { rotulo: 'Devoluções validadas', valor: reais(detalhe.total_devolvido_validado) },
            {
              rotulo: 'Devoluções a validar',
              valor: reais(detalhe.total_devolvido_pendente),
              oculto: Number(detalhe.total_devolvido_pendente) === 0,
            },
            {
              rotulo: 'Valor não reembolsado',
              explicacao: 'naoReembolsado',
              valor: reais(detalhe.valor_nao_reembolsado),
            },
            {
              rotulo: 'Solicitação',
              valor: <Link to={`/solicitacoes/${detalhe.solicitacao_id}`}>Ver a solicitação</Link>,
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

      {(detalhe.acoes.length > 0 || podeCancelarPreEnvio || aberta || avisos.length > 0) && (
        <Cartao aria-label="Ações da saída" titulo="Ações">
          {avisos}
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
                variante={VARIANTE_ACAO_SAIDA.cancelar_solicitacao}
                onClick={() => abrir('cancelar_solicitacao')}
              >
                {ROTULO_ACAO_SAIDA.cancelar_solicitacao}
              </Botao>
            )}
          </div>
          {aberta && (
            <FormularioAcaoSaida
              key={aberta.vez}
              acao={aberta.acao}
              detalhe={detalhe}
              chave={aberta.acao === 'pedir_complemento' ? chaveDoComplemento : chaveDaDevolucao}
              avisos={doFormulario}
              aoFechar={fechar}
              recarregar={recarregar}
              aoConcluir={(naTela) => {
                concluir(aberta, naTela)
                void recarregar()
              }}
              aoLerOutro={(falha) => fecharDesatualizada(aberta, falha)}
              aoFicarSemResposta={(falha) => ficarSemResposta(aberta, falha)}
              aoFalharForaDaTela={(falha) => falharForaDaTela(aberta, falha)}
            />
          )}
          {dialogo}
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

      <Cartao
        aria-label="Prestações de contas"
        titulo="Prestações de contas"
        explicacao="prestacaoDeContas"
      >
        {detalhe.prestacoes.length === 0 ? (
          <EstadoVazio>Nenhuma prestação registrada.</EstadoVazio>
        ) : (
          <ul className="lista-limpa">
            {detalhe.prestacoes.map((p) => (
              <li key={p.id} className="lista-item-linha">
                <div>
                  <span>
                    {reais(p.valor)} — {SITUACAO_DA_PRESTACAO[p.situacao] ?? p.situacao} — {p.descricao}
                    {p.registrada_por && p.registrada_por.id !== detalhe.solicitante.id
                      ? ` (por ${p.registrada_por.nome})`
                      : ''}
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
        <Cartao aria-label="Devoluções vinculadas" titulo="Devoluções vinculadas" explicacao="sobra">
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
                  {d.situacao === 'EM_VALIDACAO' && <LinkParaValidar entradaId={d.id} />}
                </div>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {detalhe.complementos.length > 0 && (
        <Cartao aria-label="Complementos" titulo="Complementos solicitados" explicacao="complemento">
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
          {[...historico].reverse().map((h) => (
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
