import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { acesso } from '../api/acesso'
import {
  relatorios,
  type CobrancaDoPerfil,
  type DadosDoPerfil,
  type EventoDoPerfil,
  type Perfil as PerfilCompleto,
} from '../api/relatorios'
import { Alerta, Campo, CargaDoItem, Pagina } from '../componentes'
import { dataCurta, dataEHora, reais } from '../formatos'
import {
  SITUACAO_DA_COBRANCA,
  SITUACAO_DO_EVENTO,
  SITUACAO_DO_PAGAMENTO,
  errosPorCampo,
  mensagemDoErro,
} from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { Botao, Cartao, EstadoVazio } from '../ui'
import { MaisDaLista } from '../MaisDaLista'
import { useCarregarMais } from '../useCarregarMais'
import { useOrdemDasRespostas } from '../useOrdemDasRespostas'
import { useErroDaLista } from '../useErroDaLista'
import { AparelhosDoApp } from './AparelhosDoApp'

const FORMA_DO_PAGAMENTO: Record<string, string> = { COMPROVANTE: 'Comprovante', EM_MAO: 'Em mão' }
const PAPEL_NO_EVENTO: Record<string, string> = {
  PROPONENTE: 'Propôs',
  PRESENCA: 'Respondeu à presença',
  PROPONENTE_E_PRESENCA: 'Propôs e respondeu à presença',
}
const RESPOSTA_DE_PRESENCA: Record<string, string> = { VOU: 'Vou', NAO_VOU: 'Não vou' }

function FormularioDoTelefone({
  telefone,
  aoSalvar,
}: {
  telefone: string
  aoSalvar: (novo: string) => void
}) {
  const [valor, definirValor] = useState(telefone)
  const [erro, definirErro] = useState<unknown>(null)
  const [salvo, definirSalvo] = useState(false)
  const protecao = useProtecao()
  const pedir = useOrdemDasRespostas()
  const campos = errosPorCampo(erro)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    definirErro(null)
    definirSalvo(false)
    const ehAtual = pedir()
    try {
      // Só o telefone vai na chamada: nome, nome de usuário e e-mail não mudam por aqui.
      const resposta = await acesso.alterarTelefone(valor)
      if (!ehAtual()) return
      definirValor(resposta.telefone)
      aoSalvar(resposta.telefone)
      definirSalvo(true)
      protecao.terminou()
    } catch (e) {
      if (ehAtual()) definirErro(e)
    }
  }

  return (
    <form
      aria-label="Telefone"
      onSubmit={(evento) => void enviar(evento)}
      onChange={protecao.aoPreencher}
    >
      <Campo
        rotulo="Telefone"
        dica="Opcional. Com DDD, de 8 a 15 dígitos."
        value={valor}
        erros={campos.telefone}
        aoMudar={definirValor}
      />
      <Alerta>{erro && !Object.keys(campos).length ? mensagemDoErro(erro) : null}</Alerta>
      <Alerta variante="ok">{salvo ? 'Telefone atualizado.' : null}</Alerta>
      <div>
        <Botao type="submit" variante="primario">
          Salvar telefone
        </Botao>
      </div>
    </form>
  )
}

function SecaoDeDados({
  dados,
  proprio,
  aoSalvarTelefone,
}: {
  dados: DadosDoPerfil
  proprio: boolean
  aoSalvarTelefone: (novo: string) => void
}) {
  return (
    <Cartao aria-label="Dados" titulo="Dados">
      <p>{dados.nome}</p>
      <p>
        {dados.nome_de_usuario}&nbsp;· {dados.email}&nbsp;· {dados.ativo ? 'Ativo' : 'Desativado'}
        {dados.admin ? '\u00a0· Admin' : ''}
      </p>
      <p>
        {dados.cargo ? `Cargo: ${dados.cargo}` : 'Sem cargo'}
        {dados.setores.length ? `\u00a0· Setores: ${dados.setores.join(', ')}` : ''}
      </p>
      <p>Cadastro em {dataEHora.format(new Date(dados.cadastrado_em))}</p>
      {(!proprio || !dados.telefone) && <p>Telefone: {dados.telefone || 'Não informado'}</p>}
      {proprio && <FormularioDoTelefone telefone={dados.telefone} aoSalvar={aoSalvarTelefone} />}
    </Cartao>
  )
}

function ItemDeCobranca({ cobranca }: { cobranca: CobrancaDoPerfil }) {
  return (
    <li className="lista-item-linha">
      <span>
        {cobranca.descricao}&nbsp;·{' '}
        {SITUACAO_DA_COBRANCA[cobranca.situacao] ?? cobranca.situacao}&nbsp;·{' '}
        {reais(cobranca.valor)}&nbsp;· vence em {dataCurta(cobranca.vencimento)}
        {cobranca.pagamentos.length > 0 && (
          <ul>
            {cobranca.pagamentos.map((pagamento, indice) => (
              <li key={`${pagamento.data_pagamento}-${indice}`}>
                {FORMA_DO_PAGAMENTO[pagamento.forma] ?? pagamento.forma}&nbsp;·{' '}
                {dataCurta(pagamento.data_pagamento)}&nbsp;·{' '}
                {SITUACAO_DO_PAGAMENTO[pagamento.situacao] ?? pagamento.situacao}
              </li>
            ))}
          </ul>
        )}
      </span>
      <Link to={`/cobrancas/${cobranca.id}`}>Abrir cobrança</Link>
    </li>
  )
}

function ItemDeEvento({ evento }: { evento: EventoDoPerfil }) {
  return (
    <li className="lista-item-linha">
      <span>
        <Link to={`/eventos/${evento.id}`}>{evento.titulo}</Link>&nbsp;·{' '}
        {dataEHora.format(new Date(evento.inicio))}&nbsp;· {evento.local}&nbsp;·{' '}
        {SITUACAO_DO_EVENTO[evento.situacao] ?? evento.situacao}&nbsp;·{' '}
        {PAPEL_NO_EVENTO[evento.papel] ?? evento.papel}
        {evento.resposta ? ` (${RESPOSTA_DE_PRESENCA[evento.resposta] ?? evento.resposta})` : ''}
      </span>
    </li>
  )
}

/** O próprio perfil (`/perfil`) ou, só para o admin, o de outro (`.../:id/perfil`). */
export function Perfil() {
  const { id } = useParams()
  const proprio = id === undefined
  const [perfil, definirPerfil] = useState<PerfilCompleto | null>(null)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()
  const maisCobrancas = useCarregarMais(id ?? '')
  const maisEventos = useCarregarMais(id ?? '')

  useEffect(() => {
    let vivo = true
    relatorios
      .perfil(id)
      .then((dados) => vivo && definirPerfil(dados))
      .catch((e: unknown) => vivo && definirErro(e))
    return () => {
      vivo = false
    }
  }, [id, tentativa, definirErro])

  function carregarCobrancas() {
    const ultima = perfil?.cobrancas.itens.at(-1)
    if (!ultima) return
    maisCobrancas.carregarMais(
      () => relatorios.cobrancas(id, ultima.id),
      (pagina) =>
        definirPerfil((atual) => {
          if (!atual) return atual
          const itens = [...atual.cobrancas.itens, ...pagina.itens]
          return { ...atual, cobrancas: { itens, tem_mais: pagina.tem_mais } }
        }),
    )
  }

  function carregarEventos() {
    const ultimo = perfil?.eventos.itens.at(-1)
    if (!ultimo) return
    maisEventos.carregarMais(
      () => relatorios.eventos(id, ultimo.id),
      (pagina) =>
        definirPerfil((atual) => {
          if (!atual) return atual
          const itens = [...atual.eventos.itens, ...pagina.itens]
          return { ...atual, eventos: { itens, tem_mais: pagina.tem_mais } }
        }),
    )
  }

  if (!perfil) {
    return (
      <Pagina titulo={proprio ? 'Meu perfil' : 'Perfil do usuário'}>
        <CargaDoItem falha={erro} aoTentar={tentarDeNovo} />
      </Pagina>
    )
  }

  // A caixa só vem no próprio perfil: se ela não veio, quem olha é o admin vendo outra pessoa.
  const naoLidas = perfil.notificacoes?.nao_lidas
  const mostrarNotificacoes = naoLidas !== undefined

  return (
    <Pagina titulo={proprio ? 'Meu perfil' : `Perfil de ${perfil.dados.nome}`}>
      {!mostrarNotificacoes && (
        <p className="ajuda">Esta consulta fica registrada no histórico de auditoria.</p>
      )}
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      <SecaoDeDados
        dados={perfil.dados}
        proprio={mostrarNotificacoes}
        aoSalvarTelefone={(telefone) =>
          definirPerfil((atual) => atual && { ...atual, dados: { ...atual.dados, telefone } })
        }
      />

      <Cartao aria-label="Histórico de pagamentos" titulo="Histórico de pagamentos">
        {perfil.cobrancas.itens.length === 0 ? (
          <EstadoVazio>Nenhuma cobrança.</EstadoVazio>
        ) : (
          <ul className="lista-limpa">
            {perfil.cobrancas.itens.map((cobranca) => (
              <ItemDeCobranca key={cobranca.id} cobranca={cobranca} />
            ))}
          </ul>
        )}
        <MaisDaLista
          temMais={perfil.cobrancas.tem_mais}
          carregando={maisCobrancas.carregando}
          falha={maisCobrancas.falha}
          aoCarregar={carregarCobrancas}
          rotulo="Carregar mais cobranças"
        />
      </Cartao>

      <Cartao aria-label="Eventos relacionados" titulo="Eventos relacionados">
        {perfil.eventos.itens.length === 0 ? (
          <EstadoVazio>Nenhum evento.</EstadoVazio>
        ) : (
          <ul className="lista-limpa">
            {perfil.eventos.itens.map((evento) => (
              <ItemDeEvento key={evento.id} evento={evento} />
            ))}
          </ul>
        )}
        <MaisDaLista
          temMais={perfil.eventos.tem_mais}
          carregando={maisEventos.carregando}
          falha={maisEventos.falha}
          aoCarregar={carregarEventos}
          rotulo="Carregar mais eventos"
        />
      </Cartao>

      {proprio && (
        <Cartao titulo="Aplicativo">
          <p>O aplicativo do clube para Android está nesta página, com o passo a passo para instalar.</p>
          <Link to="/aplicativo">Baixar o aplicativo</Link>
        </Cartao>
      )}
      {proprio && <AparelhosDoApp />}

      {mostrarNotificacoes && (
        <Cartao aria-label="Notificações" titulo="Notificações">
          <p>
            {naoLidas === 1 ? '1 não lida' : `${naoLidas} não lidas`}. A caixa fica no sino do
            cabeçalho.
          </p>
          <Link to="/preferencias">Preferências de alerta</Link>
        </Cartao>
      )}
    </Pagina>
  )
}
