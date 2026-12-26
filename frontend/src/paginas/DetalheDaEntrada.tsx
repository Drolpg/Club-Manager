import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { financeiro, urlComprovanteEntrada, type Entrada, type HistoricoFinanceiro } from '../api/financeiro'
import { CargaDoItem, Pagina } from '../componentes'
import { dataCurta, dataEHora, reais } from '../formatos'
import { SITUACAO_DA_ENTRADA, rotuloDaAcaoFinanceira } from '../mensagens'
import { tomDaSituacao } from '../situacoes'
import { Cartao, Destaque, ListaDeDetalhes, Medida, SeloDeSituacao } from '../ui'
import { useErroDaLista } from '../useErroDaLista'
import { BlocoEstorno } from './apoioSaidas'

const VOLTAR = { para: '/entradas', texto: 'Voltar às entradas' }

/**
 * O detalhe de uma entrada, só de leitura: os dados, o comprovante para quem pode vê-lo e o histórico. É
 * o destino da lista de lançamentos; validar, rejeitar e estornar continuam na tela de entradas. A regra de
 * quem vê o comprovante é da API: o link só aparece quando ela diz que o comprovante está disponível.
 */
export function DetalheDaEntrada() {
  const { id = '' } = useParams()
  const [entrada, definirEntrada] = useState<Entrada | null>(null)
  const [historico, definirHistorico] = useState<HistoricoFinanceiro[]>([])
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()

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
  }, [id, tentativa, definirErro])

  if (!entrada && !erro) return <p className="pagina">Carregando…</p>
  if (!entrada) {
    return (
      <Pagina titulo="Entrada" voltar={VOLTAR}>
        <CargaDoItem falha={erro} aoTentar={tentarDeNovo} />
      </Pagina>
    )
  }

  const decidido =
    entrada.decidido_por && entrada.decidido_em
      ? `${entrada.decidido_por.nome} (${dataEHora.format(new Date(entrada.decidido_em))}) — ` +
        entrada.motivo_texto
      : ''

  return (
    <Pagina titulo={entrada.tipo === 'DEVOLUCAO' ? 'Entrada: devolução' : 'Entrada'} voltar={VOLTAR}>
      <Destaque
        rotulo="Valor"
        valor={reais(entrada.valor)}
        selos={
          <SeloDeSituacao tom={tomDaSituacao(entrada.situacao)}>
            {SITUACAO_DA_ENTRADA[entrada.situacao] ?? entrada.situacao}
          </SeloDeSituacao>
        }
      >
        <dl className="ds-destaque-medidas">
          <Medida rotulo="Origem" valor={entrada.origem} />
          <Medida rotulo="Categoria" valor={entrada.categoria_nome} />
          <Medida rotulo="Data" valor={dataCurta(entrada.data)} />
        </dl>
      </Destaque>

      <Cartao titulo="Registro">
        <ListaDeDetalhes
          itens={[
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
