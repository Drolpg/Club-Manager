import { useEffect, useId, useState, type FormEvent } from 'react'
import {
  TIPO_DECISAO_FINANCEIRO,
  financeiro,
  type AcaoCobranca,
  type CobrancaDetalhe,
  type DecisaoQuestionamento,
  type FormaPagamento,
} from '../api/financeiro'
import { CampoDeData } from '../CampoDeData'
import { Alerta, Campo, Selecao } from '../componentes'
import type { NomeDaExplicacao } from '../explicacoes'
import { hoje, valorParaApi } from '../formatos'
import { errosPorCampo, errosPorItem, mensagemDoErro } from '../mensagens'
import {
  falhaDaAcao,
  ficouSemResposta,
  leuOutro,
  podeJaTerSidoFeita,
  useAcaoAberta,
  useNaTela,
} from '../useAcaoAberta'
import { useMotivosPorTipo, usePessoasParaEscolher } from '../useFinanceiro'
import type { AvisosDoFormulario } from '../useDescarte'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { AreaDeTexto, FalhaDasPessoas, SeletorDeMotivo, SeletorDePessoa } from './apoioFinanceiro'
import { Botao, Cartao, ComInformacao, type VarianteDeBotao } from '../ui'

const ACAO_NAO_VALE_MAIS =
  'Esta cobrança mudou depois que você a abriu, e esta ação não vale mais. Veja a situação atual.'

const ROTULO_ACAO: Record<AcaoCobranca, string> = {
  registrar_pagamento: 'Registrar pagamento',
  validar_pagamento: 'Validar pagamento',
  rejeitar_pagamento: 'Rejeitar pagamento',
  questionar: 'Questionar',
  decidir_questionamento: 'Decidir questionamento',
  isentar: 'Isentar',
  cancelar: 'Cancelar',
  justificar_divida: 'Justificar dívida',
  perdoar: 'Perdoar',
  renegociar: 'Renegociar',
  manter_divida: 'Manter dívida',
  estornar: 'Estornar',
}

const VARIANTE_DA_ACAO: Record<AcaoCobranca, VarianteDeBotao> = {
  registrar_pagamento: 'primario',
  validar_pagamento: 'primario',
  rejeitar_pagamento: 'perigo',
  cancelar: 'perigo',
  estornar: 'perigo',
  questionar: 'secundario',
  decidir_questionamento: 'secundario',
  isentar: 'secundario',
  justificar_divida: 'secundario',
  perdoar: 'secundario',
  renegociar: 'secundario',
  manter_divida: 'secundario',
}

/** As que mudam a dívida ou o saldo de um jeito que o nome não diz. */
const EXPLICACAO_DA_ACAO: Partial<Record<AcaoCobranca, NomeDaExplicacao>> = {
  isentar: 'isentar',
  cancelar: 'cancelar',
  perdoar: 'perdoar',
  renegociar: 'renegociar',
  estornar: 'estornar',
}

interface ParcelaForm {
  id: number
  valor: string
  vencimento: string
}

function FormularioAcao({
  acao,
  detalhe,
  recarregar,
  aoConcluir,
  aoLerOutro,
  aoFicarSemResposta,
  aoFalharForaDaTela,
  aoFechar,
  avisos,
}: {
  avisos: AvisosDoFormulario
  acao: AcaoCobranca
  detalhe: CobrancaDetalhe
  aoConcluir: (atualizada: CobrancaDetalhe, naTela: boolean) => void
  recarregar: () => Promise<unknown>
  aoLerOutro: (falha: unknown) => void
  aoFicarSemResposta: (falha: unknown) => void
  aoFalharForaDaTela: (falha: unknown) => void
  aoFechar: () => void
}) {
  const motivos = useMotivosPorTipo(TIPO_DECISAO_FINANCEIRO[acao] ?? null)
  const fileId = useId()
  const cobrancaId = detalhe.id
  // O que estava na tela ao abrir o formulário, e fica: a recarga por trás dele não troca o que se decide.
  const [{ pagamento_id, questionamento_id }] = useState(() => ({
    pagamento_id: detalhe.pagamentos.find((p) => p.situacao === 'EM_VALIDACAO')?.id,
    questionamento_id: detalhe.questionamentos.find((q) => q.situacao === 'ABERTO')?.id,
  }))

  const [forma, definirForma] = useState<FormaPagamento>('COMPROVANTE')
  const [dataPagamento, definirDataPagamento] = useState('')
  const [recebedorId, definirRecebedorId] = useState('')
  const recebedores = usePessoasParaEscolher(forma === 'EM_MAO' ? 'recebedor' : null)
  const [comprovante, definirComprovante] = useState<File | null>(null)

  const [motivoId, definirMotivoId] = useState('')
  const [decisaoQuest, definirDecisaoQuest] = useState<DecisaoQuestionamento>('MANTER')
  const [texto, definirTexto] = useState('')
  const [parcelas, definirParcelas] = useState<ParcelaForm[]>([{ id: 1, valor: '', vencimento: '' }])
  const [proxId, definirProxId] = useState(2)

  const { enviando, travar } = useTravaDeEnvio()
  const { aoEnviar } = avisos
  useEffect(() => aoEnviar(enviando), [aoEnviar, enviando])
  const [erro, definirErro] = useState<unknown>(null)
  const campos = errosPorCampo(erro)
  const errosDasParcelas = errosPorItem(erro, 'parcelas')
  const naTela = useNaTela()

  async function executarAcao(): Promise<CobrancaDetalhe> {
    switch (acao) {
      case 'registrar_pagamento':
        if (forma === 'EM_MAO') {
          return financeiro.registrarPagamentoEmMao(cobrancaId, {
            data_pagamento: dataPagamento,
            recebedor_id: recebedorId,
          })
        }
        return financeiro.registrarPagamentoComComprovante(cobrancaId, {
          data_pagamento: dataPagamento,
          comprovante: comprovante as File,
        })
      case 'validar_pagamento':
        return financeiro.validarPagamento(cobrancaId, { pagamento_id, motivo_id: motivoId, texto })
      case 'rejeitar_pagamento':
        return financeiro.rejeitarPagamento(cobrancaId, { pagamento_id, motivo_id: motivoId, texto })
      case 'questionar':
        return financeiro.questionar(cobrancaId, texto)
      case 'decidir_questionamento':
        return financeiro.decidirQuestionamento(cobrancaId, {
          questionamento_id,
          decisao: decisaoQuest,
          motivo_id: motivoId,
          texto,
        })
      case 'isentar':
        return financeiro.isentar(cobrancaId, texto)
      case 'cancelar':
        return financeiro.cancelarCobranca(cobrancaId, { motivo_id: motivoId, texto })
      case 'justificar_divida':
        return financeiro.justificarDivida(cobrancaId, texto)
      case 'perdoar':
        return financeiro.perdoarDivida(cobrancaId, { motivo_id: motivoId, texto })
      case 'manter_divida':
        return financeiro.manterDivida(cobrancaId, { motivo_id: motivoId, texto })
      case 'estornar': {
        const resp = await financeiro.estornarCobranca(cobrancaId, {
          motivo_id: motivoId,
          justificativa: texto,
        })
        return resp.registro
      }
      case 'renegociar':
        return financeiro.renegociarDivida(cobrancaId, {
          motivo_id: motivoId,
          texto,
          parcelas: parcelas.map(({ valor, vencimento }) => ({ valor: valorParaApi(valor), vencimento })),
        })
    }
  }

  async function executar() {
    if (acao === 'registrar_pagamento' && forma === 'COMPROVANTE' && !comprovante) {
      definirErro(new Error('Anexe o comprovante do pagamento.'))
      return
    }
    definirErro(null)
    aoFicarSemResposta(null)
    try {
      const atualizada = await executarAcao()
      aoConcluir(atualizada, naTela.current)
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

  const precisaMotivo = acao in TIPO_DECISAO_FINANCEIRO
  return (
    <form aria-label={ROTULO_ACAO[acao]} onSubmit={confirmar} onChange={avisos.aoPreencher}>
      <ComInformacao sobre={EXPLICACAO_DA_ACAO[acao]}>
        <h3>{ROTULO_ACAO[acao]}</h3>
      </ComInformacao>
      {acao === 'registrar_pagamento' && (
        <>
          <Selecao
            rotulo="Forma"
            value={forma}
            aoMudar={(v) => definirForma(v as FormaPagamento)}
          >
            <option value="COMPROVANTE">Comprovante</option>
            <option value="EM_MAO">Em mão</option>
          </Selecao>
          <CampoDeData
            rotulo="Data do pagamento"
            max={hoje()}
            value={dataPagamento}
            aoMudar={definirDataPagamento}
            erros={campos.data_pagamento}
          />
          {forma === 'COMPROVANTE' ? (
            <div className="campo">
              <label htmlFor={fileId}>Comprovante (PDF ou imagem)</label>
              <input
                id={fileId}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(e) => definirComprovante(e.target.files?.[0] ?? null)}
              />
            </div>
          ) : (
            <>
              <SeletorDePessoa
                rotulo="Recebedor"
                pessoas={recebedores.itens}
                valor={recebedorId}
                aoMudar={definirRecebedorId}
                erros={campos.recebedor_id}
              />
              <FalhaDasPessoas pessoas={recebedores} />
            </>
          )}
        </>
      )}

      {acao === 'decidir_questionamento' && (
        <Selecao
          rotulo="Decisão"
          value={decisaoQuest}
          aoMudar={(v) => definirDecisaoQuest(v as DecisaoQuestionamento)}
        >
          <option value="MANTER">Manter cobrança</option>
          <option value="ISENTAR">Isentar cobrança</option>
          <option value="CANCELAR">Cancelar cobrança</option>
        </Selecao>
      )}

      {precisaMotivo && (
        <SeletorDeMotivo
          motivos={motivos}
          valor={motivoId}
          aoMudar={definirMotivoId}
          erros={campos.motivo_id}
        />
      )}

      {acao === 'renegociar' && (
        <div className="pilha">
          <h4>Parcelas</h4>
          {parcelas.map((p, idx) => (
            <div key={p.id} className="item-editavel">
              <Campo
                rotulo={`Valor da parcela ${idx + 1} (R$)`}
                inputMode="decimal"
                value={p.valor}
                erros={errosDasParcelas[idx]?.valor}
                aoMudar={(valor) =>
                  definirParcelas((atuais) =>
                    atuais.map((item) => (item.id === p.id ? { ...item, valor } : item)),
                  )
                }
              />
              <CampoDeData
                rotulo={`Vencimento da parcela ${idx + 1}`}
                min={hoje()}
                value={p.vencimento}
                erros={errosDasParcelas[idx]?.vencimento}
                aoMudar={(vencimento) =>
                  definirParcelas((atuais) =>
                    atuais.map((item) => (item.id === p.id ? { ...item, vencimento } : item)),
                  )
                }
              />
            </div>
          ))}
          <Botao
            type="button"
            tamanho="pequeno"
            onClick={() => {
              avisos.mexeu()
              definirParcelas((atuais) => [...atuais, { id: proxId, valor: '', vencimento: '' }])
              definirProxId((n) => n + 1)
            }}
          >
            Adicionar parcela
          </Botao>
        </div>
      )}

      {acao !== 'registrar_pagamento' && (
        <AreaDeTexto
          rotulo={
            acao === 'questionar' || acao === 'isentar' || acao === 'justificar_divida' || acao === 'estornar'
              ? 'Justificativa'
              : 'Texto (opcional)'
          }
          valor={texto}
          aoMudar={definirTexto}
          erros={campos.texto ?? campos.justificativa}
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
          variante={VARIANTE_DA_ACAO[acao] === 'perigo' ? 'perigo' : 'primario'}
          disabled={enviando}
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

/** Botões de ação dirigidos por `detalhe.acoes` e seus formulários específicos. */
export function AcoesDaCobranca({
  detalhe,
  aoAtualizar,
  buscarDetalhe,
}: {
  detalhe: CobrancaDetalhe
  aoAtualizar: (atualizada: CobrancaDetalhe) => void
  buscarDetalhe: () => Promise<boolean>
}) {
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
    ROTULO_ACAO,
    buscarDetalhe,
    detalhe.acoes,
    ACAO_NAO_VALE_MAIS,
  )

  if (detalhe.acoes.length === 0 && !aberta && avisos.length === 0) return null

  return (
    <Cartao aria-label="Ações da cobrança" titulo="Ações">
      {avisos}
      <div className="grupo-opcoes">
        {detalhe.acoes.map((acao) => (
          <Botao
            key={acao}
            type="button"
            variante={VARIANTE_DA_ACAO[acao]}
            onClick={() => abrir(acao)}
          >
            {ROTULO_ACAO[acao]}
          </Botao>
        ))}
      </div>
      {aberta && (
        <FormularioAcao
          key={aberta.vez}
          acao={aberta.acao}
          detalhe={detalhe}
          aoLerOutro={(falha) => fecharDesatualizada(aberta, falha)}
          aoFicarSemResposta={(falha) => ficarSemResposta(aberta, falha)}
          avisos={doFormulario}
          aoFechar={fechar}
          recarregar={recarregar}
          aoConcluir={(atualizada, naTela) => {
            concluir(aberta, naTela)
            aoAtualizar(atualizada)
            void recarregar()
          }}
          aoFalharForaDaTela={(falha) => falharForaDaTela(aberta, falha)}
        />
      )}
      {dialogo}
    </Cartao>
  )
}
