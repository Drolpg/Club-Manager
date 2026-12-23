import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import {
  TIPO_DECISAO_FINANCEIRO,
  financeiro,
  type AcaoCobranca,
  type CobrancaDetalhe,
  type DecisaoQuestionamento,
  type FormaPagamento,
} from '../api/financeiro'
import { Alerta, Campo, Selecao } from '../componentes'
import { valorParaApi } from '../formatos'
import { errosPorCampo, errosPorItem, mensagemDoErro } from '../mensagens'
import { useMotivosPorTipo, usePessoasParaEscolher } from '../useFinanceiro'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { AreaDeTexto, FalhaDasPessoas, SeletorDeMotivo, SeletorDePessoa } from './apoioFinanceiro'
import { Botao, Cartao, type VarianteDeBotao } from '../ui'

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

interface ParcelaForm {
  id: number
  valor: string
  vencimento: string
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

function FormularioAcao({
  acao,
  cobrancaId,
  aoConcluir,
  aoFalharForaDaTela,
  aoFechar,
}: {
  acao: AcaoCobranca
  cobrancaId: string
  aoConcluir: (atualizada: CobrancaDetalhe, naTela: boolean) => void
  aoFalharForaDaTela: (falha: unknown) => void
  aoFechar: () => void
}) {
  const motivos = useMotivosPorTipo(TIPO_DECISAO_FINANCEIRO[acao] ?? null)
  const fileId = useId()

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
  const [erro, definirErro] = useState<unknown>(null)
  const campos = errosPorCampo(erro)
  const errosDasParcelas = errosPorItem(erro, 'parcelas')
  // Se a pessoa já fechou este formulário ou abriu outro, quem conta como o envio terminou é o quadro das ações.
  const naTela = useRef(true)
  useEffect(() => {
    naTela.current = true
    return () => {
      naTela.current = false
    }
  }, [])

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
        return financeiro.validarPagamento(cobrancaId, { motivo_id: motivoId, texto })
      case 'rejeitar_pagamento':
        return financeiro.rejeitarPagamento(cobrancaId, { motivo_id: motivoId, texto })
      case 'questionar':
        return financeiro.questionar(cobrancaId, texto)
      case 'decidir_questionamento':
        return financeiro.decidirQuestionamento(cobrancaId, {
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
    try {
      const atualizada = await executarAcao()
      aoConcluir(atualizada, naTela.current)
    } catch (falha) {
      if (naTela.current) definirErro(falha)
      else aoFalharForaDaTela(falha)
    }
  }

  function confirmar(evento: FormEvent) {
    evento.preventDefault()
    void travar(executar)
  }

  const precisaMotivo = acao in TIPO_DECISAO_FINANCEIRO
  return (
    <form aria-label={ROTULO_ACAO[acao]} onSubmit={confirmar}>
      <h3>{ROTULO_ACAO[acao]}</h3>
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
          <Campo
            rotulo="Data do pagamento"
            type="date"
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
        <div>
          <h4>Parcelas</h4>
          {parcelas.map((p, idx) => (
            <div key={p.id}>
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
              <Campo
                rotulo={`Vencimento da parcela ${idx + 1}`}
                type="date"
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
}: {
  detalhe: CobrancaDetalhe
  aoAtualizar: (atualizada: CobrancaDetalhe) => void
}) {
  // `vez` distingue cada abertura: a mesma ação reaberta é outro formulário.
  const [aberta, definirAberta] = useState<{ acao: AcaoCobranca; vez: number } | null>(null)
  const [avisos, definirAvisos] = useState<AvisoDaAcao[]>([])
  const ultimaVez = useRef(0)

  function abrir(acao: AcaoCobranca) {
    if (aberta?.acao === acao) return
    ultimaVez.current += 1
    definirAberta({ acao, vez: ultimaVez.current })
    definirAvisos([])
  }

  function avisar(vez: number, texto: string, variante: AvisoDaAcao['variante']) {
    definirAvisos((atuais) => [...atuais, { vez, texto, variante }])
  }

  if (detalhe.acoes.length === 0 && !aberta && avisos.length === 0) return null

  return (
    <Cartao aria-label="Ações da cobrança" titulo="Ações">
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
          cobrancaId={detalhe.id}
          aoFechar={() => definirAberta(null)}
          aoConcluir={(atualizada, naTela) => {
            definirAberta((atual) => (atual?.vez === aberta.vez ? null : atual))
            if (!naTela) avisar(aberta.vez, `A ação "${ROTULO_ACAO[aberta.acao]}" foi concluída.`, 'ok')
            aoAtualizar(atualizada)
          }}
          aoFalharForaDaTela={(falha) => {
            avisar(aberta.vez, textoDaFalha(ROTULO_ACAO[aberta.acao], falha), 'erro')
            if (semResposta(falha)) aoAtualizar(detalhe)
          }}
        />
      )}
    </Cartao>
  )
}
