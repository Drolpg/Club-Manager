import { useParams } from 'react-router'
import { financeiro, urlReciboCobranca } from '../api/financeiro'
import { Alerta, CargaDoItem, Pagina } from '../componentes'
import { dataCurta, dataEHora, reais } from '../formatos'
import { SITUACAO_DA_COBRANCA, mensagemDoErro, rotuloDaAcaoFinanceira } from '../mensagens'
import { useSessao } from '../sessao'
import { tomDaSituacao } from '../situacoes'
import { useDetalhe } from '../useDetalhe'
import { AcoesDaCobranca } from './AcoesDaCobranca'
import { CartaoPix } from './CartaoPix'
import { SecoesDaCobranca } from './SecoesDaCobranca'
import { Cartao, ComInformacao, Destaque, Medida, SeloDeSituacao } from '../ui'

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
  const { dados, erro, recarregar, tentarDeNovo, mostrar } = useDetalhe(id, buscarCobranca)

  if (!dados) {
    return (
      <Pagina titulo="Cobrança" voltar={AS_MINHAS}>
        <CargaDoItem falha={erro} aoTentar={tentarDeNovo} />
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
          <ComInformacao sobre={detalhe.situacao === 'EM_VALIDACAO' ? 'emValidacao' : undefined}>
            <SeloDeSituacao tom={tomDaSituacao(detalhe.situacao)}>
              {SITUACAO_DA_COBRANCA[detalhe.situacao] ?? detalhe.situacao}
            </SeloDeSituacao>
          </ComInformacao>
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

      {/* Só quando a API libera o pagamento: fora disso, o código faria pagar de novo. */}
      {detalhe.acoes.includes('registrar_pagamento') && <CartaoPix detalhe={detalhe} />}

      <AcoesDaCobranca
        detalhe={detalhe}
        aoAtualizar={(atualizada) =>
          // O sucesso cujo corpo chega cortado vem vazio: o detalhe fica por conta da recarga.
          mostrar((atuais) => ({ ...atuais, detalhe: atualizada ?? atuais.detalhe }))
        }
        buscarDetalhe={recarregar}
      />

      <SecoesDaCobranca detalhe={detalhe} />

      <Cartao aria-label="Histórico" titulo="Histórico">
        <ul className="lista-limpa">
          {[...historico].reverse().map((h) => (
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
