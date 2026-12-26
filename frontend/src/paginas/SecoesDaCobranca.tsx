import type { ReactNode } from 'react'
import {
  urlComprovanteCobranca,
  type CobrancaDetalhe,
  type PessoaFinanceira,
} from '../api/financeiro'
import { dataCurta, dataEHora, reais } from '../formatos'
import {
  DECISAO_DA_DIVIDA,
  DECISAO_DO_QUESTIONAMENTO,
  SITUACAO_DO_PAGAMENTO,
  SITUACAO_DO_QUESTIONAMENTO,
} from '../mensagens'
import { Cartao } from '../ui'
import { BlocoEstorno } from './apoioSaidas'

const quando = (instante: string) => dataEHora.format(new Date(instante))

/** Quem decidiu, o motivo e o que escreveu. Só o que a API mandou; sem decisão, nada. */
function Decisao({
  por,
  em,
  motivo,
  texto,
}: {
  por: PessoaFinanceira | null
  em?: string | null
  motivo: string
  texto: string
}) {
  if (!por) return null
  return (
    <>
      <p className="lista-item-meta">
        Decidido por {por.nome}
        {em && ` em ${quando(em)}`}
      </p>
      {motivo && <p className="lista-item-meta">Motivo: {motivo}</p>}
      {texto && <p className="lista-item-meta">{texto}</p>}
    </>
  )
}

function Secao({ nome, titulo = nome, children }: { nome: string; titulo?: string; children: ReactNode }) {
  return (
    <Cartao aria-label={nome} titulo={titulo}>
      {children}
    </Cartao>
  )
}

/** O que já aconteceu com a cobrança: pagamentos, questionamentos e cada decisão, com o motivo. */
export function SecoesDaCobranca({ detalhe }: { detalhe: CobrancaDetalhe }) {
  const { convocacao, renegociacao, isencao, cancelamento, perdao, estorno } = detalhe
  return (
    <>
      {detalhe.pagamentos.length > 0 && (
        <Secao nome="Pagamentos">
          <ul className="lista-limpa">
            {detalhe.pagamentos.map((p) => (
              <li key={p.id} className="lista-item-linha">
                <div>
                  <span>
                    {p.forma === 'EM_MAO' ? 'Em mão' : 'Comprovante'} em {dataCurta(p.data_pagamento)} —{' '}
                    {SITUACAO_DO_PAGAMENTO[p.situacao] ?? p.situacao}
                    {p.recebedor && ` (Recebedor: ${p.recebedor.nome})`}
                  </span>
                  <Decisao
                    por={p.decidido_por}
                    em={p.decidido_em}
                    motivo={p.motivo_texto}
                    texto={p.decisao_texto}
                  />
                </div>
                {p.comprovante_disponivel && (
                  <a
                    href={urlComprovanteCobranca(detalhe.id, p.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Abrir comprovante
                  </a>
                )}
              </li>
            ))}
          </ul>
        </Secao>
      )}

      {detalhe.questionamentos.length > 0 && (
        <Secao nome="Questionamentos">
          <ul className="lista-limpa">
            {detalhe.questionamentos.map((q) => (
              <li key={q.id} className="lista-item-linha">
                <div>
                  <p>{q.texto}</p>
                  <p className="lista-item-meta">
                    {SITUACAO_DO_QUESTIONAMENTO[q.situacao] ?? q.situacao}
                    {q.decisao && `: ${DECISAO_DO_QUESTIONAMENTO[q.decisao] ?? q.decisao}`}
                  </p>
                  <Decisao
                    por={q.decidido_por}
                    em={q.decidido_em}
                    motivo={q.motivo_texto}
                    texto={q.decisao_texto}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      {convocacao && (
        <Secao nome="Convocação" titulo="Convocação de inadimplência">
          <p>Convocado em {quando(convocacao.convocado_em)}</p>
          {convocacao.justificativa_do_devedor && (
            <p>Justificativa: {convocacao.justificativa_do_devedor}</p>
          )}
          {convocacao.decisao && <p>{DECISAO_DA_DIVIDA[convocacao.decisao] ?? convocacao.decisao}</p>}
          <Decisao
            por={convocacao.decidido_por}
            em={convocacao.decidido_em}
            motivo={convocacao.motivo_texto}
            texto={convocacao.decisao_texto}
          />
        </Secao>
      )}

      {renegociacao && (
        <Secao nome="Renegociação">
          <p>
            Valor acordado: {reais(renegociacao.valor_acordado)} em {renegociacao.quantidade_parcelas}{' '}
            {renegociacao.quantidade_parcelas === 1 ? 'parcela' : 'parcelas'}
          </p>
          <Decisao
            por={renegociacao.decidido_por}
            em={renegociacao.criada_em}
            motivo={renegociacao.motivo_texto}
            texto={renegociacao.decisao_texto}
          />
        </Secao>
      )}

      {isencao && (
        <Secao nome="Isenção">
          <Decisao por={isencao.por} motivo="" texto={`Justificativa: ${isencao.justificativa}`} />
        </Secao>
      )}
      {cancelamento && (
        <Secao nome="Cancelamento">
          <Decisao por={cancelamento.por} motivo={cancelamento.motivo_texto} texto={cancelamento.texto} />
        </Secao>
      )}
      {perdao && (
        <Secao nome="Perdão">
          <Decisao por={perdao.por} motivo={perdao.motivo_texto} texto={perdao.texto} />
        </Secao>
      )}

      {estorno && <BlocoEstorno estorno={estorno} />}
    </>
  )
}
