import { useState } from 'react'
import { Link, useParams } from 'react-router'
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
import { useDetalhe } from '../useDetalhe'
import { AcoesDaCobranca } from './AcoesDaCobranca'
import { QrCodePix } from './QrCodePix'
import { BlocoEstorno } from './apoioSaidas'
import { Botao, Cartao, ListaDeDetalhes, SeloDeSituacao } from '../ui'

function tomDaCobranca(situacao: string): 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca' {
  switch (situacao) {
    case 'PAGA':
      return 'ok'
    case 'EM_VALIDACAO':
    case 'EM_ABERTO':
      return 'marca'
    case 'ATRASADA':
    case 'QUESTIONADA':
      return 'aviso'
    case 'CANCELADA':
    case 'ESTORNADA':
      return 'erro'
    default:
      return 'neutro'
  }
}

const buscarCobranca = async (id: string) => {
  const [detalhe, historico] = await Promise.all([
    financeiro.detalheCobranca(id),
    financeiro.historicoCobranca(id),
  ])
  return { detalhe, historico }
}

/** Detalhe da cobrança: Pix copia e cola, QR Code SVG seguro, comprovantes, recibo e ações. */
export function DetalheDaCobranca() {
  const { id = '' } = useParams()
  const { dados, erro, recarregar, mostrar } = useDetalhe(id, buscarCobranca)
  const [copiado, definirCopiado] = useState(false)

  async function copiarPix(codigo: string) {
    await navigator.clipboard?.writeText(codigo)
    definirCopiado(true)
  }

  if (!dados) {
    return (
      <Pagina titulo="Cobrança">
        <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
        {!erro && <p>Carregando…</p>}
      </Pagina>
    )
  }

  const { detalhe, historico } = dados
  return (
    <Pagina
      titulo={detalhe.descricao}
      acoes={<Link to="/minhas-cobrancas">Voltar às minhas cobranças</Link>}
    >
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>

      <Cartao>
        <ListaDeDetalhes
          itens={[
            {
              rotulo: 'Situação',
              valor: (
                <SeloDeSituacao tom={tomDaCobranca(detalhe.situacao)}>
                  {SITUACAO_DA_COBRANCA[detalhe.situacao] ?? detalhe.situacao}
                </SeloDeSituacao>
              ),
            },
            { rotulo: 'Devedor', valor: detalhe.devedor.nome },
            { rotulo: 'Categoria', valor: detalhe.categoria_nome },
            { rotulo: 'Valor', valor: reais(detalhe.valor) },
            { rotulo: 'Vencimento', valor: dataCurta(detalhe.vencimento) },
          ]}
        />
        {detalhe.situacao === 'PAGA' && (
          <p>
            <a href={urlReciboCobranca(detalhe.id)} target="_blank" rel="noopener noreferrer">
              Baixar recibo (PDF)
            </a>
          </p>
        )}
      </Cartao>

      <Cartao aria-label="Pagamento via Pix" titulo="Pix">
        <p>
          Chave {detalhe.pix_chave} — {detalhe.pix_nome_recebedor} ({detalhe.pix_cidade})
        </p>
        <QrCodePix svg={detalhe.qrcode_svg} />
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
