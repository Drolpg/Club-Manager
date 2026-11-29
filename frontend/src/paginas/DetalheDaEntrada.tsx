import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { financeiro, urlComprovanteEntrada, type Entrada, type HistoricoFinanceiro } from '../api/financeiro'
import { Alerta, Pagina } from '../componentes'
import { dataCurta, dataEHora, reais } from '../formatos'
import { SITUACAO_DA_ENTRADA, mensagemDoErro, rotuloDaAcaoFinanceira } from '../mensagens'
import { Cartao, ListaDeDetalhes, SeloDeSituacao } from '../ui'
import { BlocoEstorno } from './apoioSaidas'

function tomDaEntrada(situacao: string): 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca' {
  switch (situacao) {
    case 'VALIDADA':
      return 'ok'
    case 'EM_VALIDACAO':
      return 'marca'
    case 'REJEITADA':
    case 'ESTORNADA':
      return 'erro'
    default:
      return 'neutro'
  }
}

/**
 * O detalhe de uma entrada, só de leitura (D9): os dados, o comprovante para quem pode vê-lo e o histórico. É
 * o destino da lista de lançamentos; validar, rejeitar e estornar continuam na tela de entradas. A regra de
 * quem vê o comprovante é da API: o link só aparece quando ela diz que o comprovante está disponível.
 */
export function DetalheDaEntrada() {
  const { id = '' } = useParams()
  const [entrada, definirEntrada] = useState<Entrada | null>(null)
  const [historico, definirHistorico] = useState<HistoricoFinanceiro[]>([])
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    let vivo = true
    Promise.all([financeiro.entrada(id), financeiro.historicoEntrada(id)])
      .then(([dados, registros]) => {
        if (!vivo) return
        definirEntrada(dados)
        definirHistorico(registros)
      })
      .catch((falha) => vivo && definirErro(falha))
    return () => {
      vivo = false
    }
  }, [id])

  if (erro) {
    return (
      <Pagina titulo="Entrada">
        <Alerta>{mensagemDoErro(erro)}</Alerta>
      </Pagina>
    )
  }
  if (!entrada) return <p className="pagina">Carregando…</p>

  const decidido =
    entrada.decidido_por && entrada.decidido_em
      ? `${entrada.decidido_por.nome} (${dataEHora.format(new Date(entrada.decidido_em))}) — ` +
        entrada.motivo_texto
      : ''

  return (
    <Pagina titulo={entrada.tipo === 'DEVOLUCAO' ? 'Entrada: devolução' : 'Entrada'}>
      <Cartao>
        <ListaDeDetalhes
          itens={[
            { rotulo: 'Origem', valor: entrada.origem },
            { rotulo: 'Categoria', valor: entrada.categoria_nome },
            { rotulo: 'Valor', valor: reais(entrada.valor) },
            { rotulo: 'Data', valor: dataCurta(entrada.data) },
            {
              rotulo: 'Situação',
              valor: (
                <SeloDeSituacao tom={tomDaEntrada(entrada.situacao)}>
                  {SITUACAO_DA_ENTRADA[entrada.situacao] ?? entrada.situacao}
                </SeloDeSituacao>
              ),
            },
            { rotulo: 'Evidência', valor: entrada.evidencia_texto || '—' },
            {
              rotulo: 'Registrada por',
              valor: `${entrada.registrada_por.nome} (${dataEHora.format(new Date(entrada.registrada_em))})`,
            },
            {
              rotulo: 'Decidida por',
              valor: decidido,
              oculto: !(entrada.decidido_por && entrada.decidido_em),
            },
          ]}
        />
        {entrada.saida_id && (
          <p>
            <Link to={`/saidas/${entrada.saida_id}`}>Ver a saída de origem</Link>
          </p>
        )}
        {entrada.comprovante_disponivel && (
          <p>
            <a href={urlComprovanteEntrada(entrada.id)}>Comprovante: {entrada.comprovante_nome}</a>
          </p>
        )}
      </Cartao>
      {entrada.estorno && <BlocoEstorno estorno={entrada.estorno} />}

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
