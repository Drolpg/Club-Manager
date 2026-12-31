import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { aprovacoes, type DetalheDaSolicitacao } from '../api/aprovacoes'
import {
  eventos,
  type AcaoDoEvento,
  type DetalheDoEvento,
  type Pessoa,
  type RegistroDoHistorico,
  type Resposta,
  type SaidaDoEvento,
} from '../api/eventos'
import { CampoDeData } from '../CampoDeData'
import { Alerta, Campo, CargaDoItem, Pagina } from '../componentes'
import { dataCurta, dataEHora, hoje, reais } from '../formatos'
import {
  DECISAO_DA_SOLICITACAO,
  SITUACAO_DA_SAIDA,
  SITUACAO_DA_SOLICITACAO,
  SITUACAO_DO_EVENTO,
  errosPorCampo,
  mensagemDoErro,
  rotuloDaAcaoNoEvento,
} from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { tomDaSituacao } from '../situacoes'
import { Botao, Cartao, Destaque, LinkBotao, Medida, SeloDeSituacao, type VarianteDeBotao } from '../ui'
import { falhaDaAcao, ficouSemResposta } from '../useAcaoAberta'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { useErroDaLista } from '../useErroDaLista'
import { CorrigirEvento } from './EventoContestado'
import { OrcamentoDoEvento } from './OrcamentoDoEvento'

function nomes(pessoas: Pessoa[]): string {
  return pessoas.length ? pessoas.map((p) => p.nome).join(', ') : 'ninguém'
}

/** As decisões e os motivos vêm da rota do motor; o site não repete a regra. */
function Solicitacao({ titulo, id, versao }: { titulo: string; id: string; versao: number }) {
  const [detalhe, definirDetalhe] = useState<DetalheDaSolicitacao | null>(null)
  const [falhou, definirFalhou] = useState(false)

  useEffect(() => {
    let vivo = true
    aprovacoes
      .detalhe(id)
      .then((lido) => {
        if (!vivo) return
        definirDetalhe(lido)
        definirFalhou(false)
      })
      .catch(() => vivo && definirFalhou(true))
    return () => {
      vivo = false
    }
  }, [id, versao])

  return (
    <Cartao aria-label={titulo} titulo={titulo}>
      {falhou && (
        <>
          <Alerta>Não foi possível carregar a solicitação.</Alerta>
          {!detalhe && <Link to={`/solicitacoes/${id}`}>Ver a solicitação</Link>}
        </>
      )}
      {detalhe && (
        <>
          <p>
            {SITUACAO_DA_SOLICITACAO[detalhe.situacao] ?? detalhe.situacao}&nbsp;·{' '}
            <Link to={`/solicitacoes/${id}`}>Ver a solicitação</Link>
          </p>
          <ul className="lista">
            {detalhe.versoes.map(
              ({ numero, decisao }) =>
                decisao && (
                  <li key={numero}>
                    Versão {numero}: {DECISAO_DA_SOLICITACAO[decisao.tipo] ?? decisao.tipo} por{' '}
                    {decisao.aprovador.nome} — {decisao.motivo_texto}
                    {decisao.mensagem ? `. ${decisao.mensagem}` : ''}
                  </li>
                ),
            )}
          </ul>
        </>
      )}
    </Cartao>
  )
}

function Saida({ eventoId, versao }: { eventoId: string; versao: number }) {
  const [saidas, definirSaidas] = useState<SaidaDoEvento[]>([])
  const [falhou, definirFalhou] = useState(false)

  useEffect(() => {
    let vivo = true
    eventos
      .saidas(eventoId)
      .then((pagina) => {
        if (!vivo) return
        definirSaidas(pagina.itens)
        definirFalhou(false)
      })
      .catch(() => vivo && definirFalhou(true))
    return () => {
      vivo = false
    }
  }, [eventoId, versao])

  if (falhou) return <Alerta>Não foi possível carregar as saídas do orçamento.</Alerta>
  if (saidas.length === 0) return null

  return (
    <Cartao titulo="Saídas do orçamento">
      <ul className="lista">
        {saidas.map((saida) => (
          <li key={saida.id}>
            Saída {SITUACAO_DA_SAIDA[saida.situacao] ?? saida.situacao}: aprovado{' '}
            {reais(saida.valor_aprovado)}, enviado {reais(saida.total_enviado)}&nbsp;·{' '}
            <Link to={`/saidas/${saida.id}`}>Ver a saída</Link>
          </li>
        ))}
      </ul>
    </Cartao>
  )
}

function FormularioComTexto({
  titulo,
  rotulo,
  dica,
  campo,
  variante = 'secundario',
  aoEnviar,
  aoFicarSemResposta,
  extra,
}: {
  titulo: string
  rotulo: string
  dica?: string
  campo: string
  variante?: VarianteDeBotao
  aoEnviar: (texto: string, data: string) => Promise<void>
  aoFicarSemResposta: (falha: unknown) => void
  extra?: { rotulo: string }
}) {
  const [texto, definirTexto] = useState('')
  const [data, definirData] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const { enviando, travar } = useTravaDeEnvio()
  const protecao = useProtecao(enviando)
  const campos = errosPorCampo(erro)

  async function executar() {
    definirErro(null)
    try {
      await aoEnviar(texto, data)
      protecao.terminou()
    } catch (e) {
      const falha = falhaDaAcao(e)
      definirErro(falha)
      if (ficouSemResposta(falha)) aoFicarSemResposta(falha)
    }
  }

  function enviar(formulario: FormEvent) {
    formulario.preventDefault()
    void travar(executar)
  }

  return (
    <Cartao>
      <form aria-label={titulo} onSubmit={enviar} onChange={protecao.aoPreencher}>
        <h2 className="ds-cartao-titulo">{titulo}</h2>
        {extra && (
          <CampoDeData
            rotulo={extra.rotulo}
            max={hoje()}
            value={data}
            erros={campos.data}
            aoMudar={definirData}
          />
        )}
        <Campo rotulo={rotulo} dica={dica} value={texto} erros={campos[campo]} aoMudar={definirTexto} />
        <Alerta>{erro && !Object.keys(campos).length ? mensagemDoErro(erro) : null}</Alerta>
        <div>
          <Botao type="submit" variante={variante} disabled={enviando}>
            {titulo}
          </Botao>
        </div>
      </form>
    </Cartao>
  )
}

/** Dados, proponente, solicitações com decisões e motivos, orçamento, presenças e histórico. As ações
 * são só as que vierem em `acoes`; a API confere de novo cada uma. */
export function DetalheDoEvento() {
  const { id = '' } = useParams()
  const [evento, definirEvento] = useState<DetalheDoEvento | null>(null)
  const [registros, definirRegistros] = useState<RegistroDoHistorico[]>([])
  const [historicoFalhou, definirHistoricoFalhou] = useState(false)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()
  const [erroDaPresenca, definirErroDaPresenca] = useState<unknown>(null)
  const [versao, definirVersao] = useState(0)
  const [semResposta, definirSemResposta] = useState<{ acao: AcaoDoEvento; falha: unknown } | null>(null)

  useEffect(() => {
    let vivo = true
    eventos
      .detalhe(id)
      .then((dados) => {
        if (!vivo) return
        definirEvento(dados)
        definirErro(null)
      })
      .catch((e: unknown) => vivo && definirErro(e))
    eventos
      .registros(id)
      .then((dados) => {
        if (!vivo) return
        definirRegistros(dados)
        definirHistoricoFalhou(false)
      })
      .catch(() => vivo && definirHistoricoFalhou(true))
    return () => {
      vivo = false
    }
  }, [id, versao, tentativa, definirErro])

  if (!evento) {
    return (
      <Pagina titulo="Evento" voltar={{ para: '/eventos', texto: 'Voltar ao calendário' }}>
        <CargaDoItem falha={erro} aoTentar={tentarDeNovo} />
      </Pagina>
    )
  }

  const pode = (acao: string) => evento.acoes.includes(acao as never)
  // O quadro de presenças só faz sentido no evento publicado ou realizado (regra 12).
  const comPresencas = evento.situacao === 'PUBLICADO' || evento.situacao === 'REALIZADO'
  const atualizar = (novo: DetalheDoEvento) => {
    definirEvento(novo)
    definirVersao(versao + 1)
    definirSemResposta(null)
  }
  const conferir = (acao: AcaoDoEvento) => (falha: unknown) => {
    definirSemResposta({ acao, falha })
    definirVersao((atual) => atual + 1)
  }

  async function responder(resposta: Resposta) {
    definirErroDaPresenca(null)
    try {
      const presencas = await eventos.responder(id, resposta)
      if (evento) definirEvento({ ...evento, presencas })
    } catch (e) {
      definirErroDaPresenca(e)
    }
  }

  return (
    <Pagina
      titulo={evento.titulo}
      voltar={{ para: '/eventos', texto: 'Voltar ao calendário' }}
      acoes={
        pode('editar') ? <LinkBotao to={`/eventos/${evento.id}/editar`}>Editar evento</LinkBotao> : undefined
      }
    >
      <Destaque
        rotulo="Data e hora"
        valor={`${dataCurta(evento.inicio.slice(0, 10))} às ${evento.inicio.slice(11, 16)}`}
        selos={
          <SeloDeSituacao tom={tomDaSituacao(evento.situacao)}>
            {SITUACAO_DO_EVENTO[evento.situacao] ?? evento.situacao}
          </SeloDeSituacao>
        }
      >
        <dl className="ds-destaque-medidas">
          <Medida rotulo="Local" valor={evento.local} />
          <Medida rotulo="Categoria" valor={evento.categoria_nome} />
          <Medida rotulo="Envolve custo" valor={evento.envolve_custo ? 'Sim' : 'Não'} />
        </dl>
      </Destaque>
      {evento.solicitacao_do_evento.situacao === 'CONTESTADA' && pode('editar') && (
        <CorrigirEvento eventoId={evento.id} />
      )}
      <Cartao titulo="Sobre o evento">
        {evento.descricao && <p>{evento.descricao}</p>}
        <p>Proposto por {evento.proponente.nome}</p>
        {evento.realizacao && (
          <p>
            Realizado em {dataCurta(evento.realizacao.data)} por {evento.realizacao.por?.nome ?? 'o sistema'}
            {evento.realizacao.motivo ? ` — ${evento.realizacao.motivo}` : ''}
          </p>
        )}
        {evento.cancelamento && (
          <p>
            Cancelado{' '}
            {evento.cancelamento.pelo_sistema
              ? 'pelo sistema'
              : `por ${evento.cancelamento.por?.nome ?? ''}`}
            : {evento.cancelamento.motivo}
          </p>
        )}
      </Cartao>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      {/* A ação foi feita e saiu da lista: o formulário dela, que mostrava a mensagem, já não está aqui. */}
      {semResposta && !pode(semResposta.acao) && <Alerta>{mensagemDoErro(semResposta.falha)}</Alerta>}

      {/* `versao` faz as solicitações e a saída serem lidas de novo depois de cada ação. */}
      <Solicitacao titulo="Solicitação do evento" id={evento.solicitacao_do_evento.id} versao={versao} />
      {evento.orcamento && (
        <>
          <Solicitacao titulo="Orçamento" id={evento.orcamento.solicitacao_id} versao={versao} />
          <Saida eventoId={evento.id} versao={versao} />
        </>
      )}
      {pode('vincular_orcamento') && (
        <OrcamentoDoEvento
          evento={evento}
          aoConcluir={atualizar}
          aoFicarSemResposta={conferir('vincular_orcamento')}
        />
      )}

      {comPresencas && (
        <Cartao aria-label="Presenças" titulo="Presenças">
          <p>Vão: {nomes(evento.presencas.vou)}</p>
          <p>Não vão: {nomes(evento.presencas.nao_vou)}</p>
          <p>Não responderam: {nomes(evento.presencas.sem_resposta)}</p>
          {pode('responder_presenca') && (
            <div className="grupo-opcoes">
              <Botao
                type="button"
                variante="secundario"
                className={evento.presencas.minha === 'VOU' ? 'marcado' : undefined}
                aria-pressed={evento.presencas.minha === 'VOU'}
                onClick={() => void responder('VOU')}
              >
                Vou
              </Botao>
              <Botao
                type="button"
                variante="secundario"
                className={evento.presencas.minha === 'NAO_VOU' ? 'marcado' : undefined}
                aria-pressed={evento.presencas.minha === 'NAO_VOU'}
                onClick={() => void responder('NAO_VOU')}
              >
                Não vou
              </Botao>
            </div>
          )}
          <Alerta>{erroDaPresenca ? mensagemDoErro(erroDaPresenca) : null}</Alerta>
        </Cartao>
      )}

      {pode('reabrir') && (
        <FormularioComTexto
          titulo="Reabrir evento"
          rotulo="Justificativa"
          campo="justificativa"
          variante="secundario"
          aoEnviar={async (texto) => atualizar(await eventos.reabrir(id, texto))}
          aoFicarSemResposta={conferir('reabrir')}
        />
      )}
      {pode('confirmar_realizacao') && (
        <FormularioComTexto
          titulo="Confirmar realização"
          rotulo="Motivo da data diferente"
          dica="Só é preciso se o evento aconteceu em outra data."
          campo="motivo"
          variante="primario"
          extra={{ rotulo: 'Data em que aconteceu' }}
          aoEnviar={async (texto, data) => atualizar(await eventos.realizar(id, data || null, texto))}
          aoFicarSemResposta={conferir('confirmar_realizacao')}
        />
      )}
      {pode('cancelar') && (
        <FormularioComTexto
          titulo="Cancelar evento"
          rotulo="Motivo do cancelamento"
          campo="motivo"
          variante="perigo"
          aoEnviar={async (texto) => atualizar(await eventos.cancelar(id, texto))}
          aoFicarSemResposta={conferir('cancelar')}
        />
      )}

      <Cartao aria-label="Histórico" titulo="Histórico">
        <Alerta>{historicoFalhou ? 'Não foi possível carregar o histórico.' : null}</Alerta>
        <ul className="lista-limpa">
          {registros.map((registro, indice) => (
            <li key={`${registro.criado_em}-${indice}`} className="lista-item-linha">
              <span>
                {rotuloDaAcaoNoEvento(registro.acao)}&nbsp;· {registro.ator?.nome ?? 'o sistema'}
                {registro.justificativa ? ` — ${registro.justificativa}` : ''}
              </span>
              <span className="lista-item-meta">{dataEHora.format(new Date(registro.criado_em))}</span>
            </li>
          ))}
        </ul>
      </Cartao>
    </Pagina>
  )
}
