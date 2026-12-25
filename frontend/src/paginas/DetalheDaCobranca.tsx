import { useState } from 'react'
import { useParams } from 'react-router'
import {
  financeiro,
  urlComprovanteCobranca,
  urlReciboCobranca,
} from '../api/financeiro'
import { Alerta, Pagina } from '../componentes'
import { dataCurta, dataEHora, reais } from '../formatos'
import {
  SITUACAO_DA_COBRANCA,
  SITUACAO_DO_PAGAMENTO,
  mensagemDoErro,
  rotuloDaAcaoFinanceira,
} from '../mensagens'
import { useSessao } from '../sessao'
import { tomDaSituacao } from '../situacoes'
import { useDetalhe } from '../useDetalhe'
import { AcoesDaCobranca } from './AcoesDaCobranca'
import { QrCodePix } from './QrCodePix'
import { BlocoEstorno } from './apoioSaidas'
import { Botao, Cartao, Destaque, Medida, SeloDeSituacao } from '../ui'

const buscarCobranca = async (id: string) => {
  const [detalhe, historico] = await Promise.all([
    financeiro.detalheCobranca(id),
    financeiro.historicoCobranca(id),
  ])
  return { detalhe, historico }
}

const AS_MINHAS = { para: '/minhas-cobrancas', texto: 'Voltar às minhas cobranças' }
const AS_DO_CLUBE = { para: '/cobrancas', texto: 'Voltar às cobranças' }

/** Detalhe da cobrança: Pix copia e cola, QR Code SVG seguro, comprovantes, recibo e ações. */
export function DetalheDaCobranca() {
  const { id = '' } = useParams()
  const { usuario } = useSessao()
  const { dados, erro, recarregar, mostrar } = useDetalhe(id, buscarCobranca)
  const [copiado, definirCopiado] = useState(false)

  async function copiarPix(codigo: string) {
    await navigator.clipboard?.writeText(codigo)
    definirCopiado(true)
  }

  if (!dados) {
    return (
      <Pagina titulo="Cobrança" voltar={AS_MINHAS}>
        <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
        {!erro && <p>Carregando…</p>}
      </Pagina>
    )
  }

  const { detalhe, historico } = dados
  return (
    <Pagina
      titulo={detalhe.descricao}
      voltar={detalhe.devedor.id === usuario?.id ? AS_MINHAS : AS_DO_CLUBE}
    >
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>

      <Destaque
        rotulo="Valor"
        valor={reais(detalhe.valor)}
        selos={
          <SeloDeSituacao tom={tomDaSituacao(detalhe.situacao)}>
            {SITUACAO_DA_COBRANCA[detalhe.situacao] ?? detalhe.situacao}
          </SeloDeSituacao>
        }
      >
        <dl className="ds-destaque-medidas">
          <Medida rotulo="Devedor" valor={detalhe.devedor.nome} />
          <Medida rotulo="Categoria" valor={detalhe.categoria_nome} />
          <Medida rotulo="Vencimento" valor={dataCurta(detalhe.vencimento)} />
        </dl>
        {detalhe.situacao === 'PAGA' && (
          <a
            className="ds-destaque-link"
            href={urlReciboCobranca(detalhe.id)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Baixar recibo (PDF)
          </a>
        )}
      </Destaque>

      <Cartao aria-label="Pagamento via Pix" titulo="Pix">
        <p>
          Chave {detalhe.pix_chave} — {detalhe.pix_nome_recebedor} ({detalhe.pix_cidade})
        </p>
        <div className="quadro-do-pix">
          <QrCodePix svg={detalhe.qrcode_svg} />
        </div>
        <div className="grupo-opcoes">
          <input
            readOnly
            aria-label="Pix copia e cola"
            value={detalhe.pix_copia_e_cola}
            onFocus={(e) => e.target.select()}
          />
          <Botao type="button" onClick={() => void copiarPix(detalhe.pix_copia_e_cola)}>
            Copiar código Pix
          </Botao>
          {copiado && <span role="status">Código Pix copiado.</span>}
        </div>
      </Cartao>

      <AcoesDaCobranca
        detalhe={detalhe}
        aoAtualizar={(atualizada) =>
          // O sucesso cujo corpo chega cortado vem vazio: o detalhe fica por conta da recarga.
          mostrar((atuais) => ({ ...atuais, detalhe: atualizada ?? atuais.detalhe }))
        }
        buscarDetalhe={recarregar}
      />

      {detalhe.pagamentos.length > 0 && (
        <Cartao aria-label="Pagamentos" titulo="Pagamentos">
          <ul className="lista-limpa">
            {detalhe.pagamentos.map((p) => (
              <li key={p.id} className="lista-item-linha">
                <span>
                  {p.forma === 'EM_MAO' ? 'Em mão' : 'Comprovante'} em {dataCurta(p.data_pagamento)} —{' '}
                  {SITUACAO_DO_PAGAMENTO[p.situacao] ?? p.situacao}
                  {p.recebedor && ` (Recebedor: ${p.recebedor.nome})`}
                </span>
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
        </Cartao>
      )}

      {detalhe.questionamentos.length > 0 && (
        <Cartao aria-label="Questionamentos" titulo="Questionamentos">
          <ul className="lista-limpa">
            {detalhe.questionamentos.map((q) => (
              <li key={q.id} className="lista-item-linha">
                <div>
                  <p>{q.texto}</p>
                  <p className="lista-item-meta">
                    {q.situacao}
                    {q.motivo_texto ? ` — ${q.motivo_texto}` : ''}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {detalhe.convocacao && (
        <Cartao aria-label="Convocação" titulo="Convocação de inadimplência">
          <p>Convocado em {dataEHora.format(new Date(detalhe.convocacao.convocado_em))}</p>
          {detalhe.convocacao.justificativa_do_devedor && (
            <p>Justificativa: {detalhe.convocacao.justificativa_do_devedor}</p>
          )}
        </Cartao>
      )}

      {detalhe.renegociacao && (
        <Cartao aria-label="Renegociação" titulo="Renegociação">
          <p>
            Valor acordado: {reais(detalhe.renegociacao.valor_acordado)} em{' '}
            {detalhe.renegociacao.quantidade_parcelas} parcela(s)
          </p>
        </Cartao>
      )}

      {detalhe.estorno && <BlocoEstorno estorno={detalhe.estorno} />}

      <Cartao aria-label="Histórico" titulo="Histórico">
        <ul className="lista-limpa">
          {historico.map((h) => (
            <li key={`${h.acao}-${h.criado_em}`} className="lista-item-linha">
              <span>
                {rotuloDaAcaoFinanceira(h.acao)} — {h.ator?.nome ?? 'Sistema'}
              </span>
              <span className="lista-item-meta">{dataEHora.format(new Date(h.criado_em))}</span>
            </li>
          ))}
        </ul>
      </Cartao>
    </Pagina>
  )
}
