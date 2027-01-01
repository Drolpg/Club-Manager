import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { ApiError } from '../api/client'
import {
  comunicacao,
  TIPOS_DE_REACAO,
  type Comentario,
  type Comunicado,
  type Pessoa,
  type TipoDeReacao,
} from '../api/comunicacao'
import { Alerta, AreaDeTexto, Campo, CargaDoItem, FalhaComNovaTentativa, Pagina } from '../componentes'
import { dataEHora } from '../formatos'
import { ROTULO_DA_REACAO, TIPO_DE_COMUNICADO, errosPorCampo, mensagemDoErro } from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { useSessao } from '../sessao'
import { Botao, Cartao, LinkBotao, SeloDeSituacao } from '../ui'
import { MaisDaLista } from '../MaisDaLista'
import { useCarregarMais } from '../useCarregarMais'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { useErroDaLista } from '../useErroDaLista'
import { DocumentosLigados, Reacoes, TextoLivre } from './apoioFeed'

function QuemReagiu({ comunicado }: { comunicado: Comunicado }) {
  const quem = comunicado.reacoes.quem
  const tipos = TIPOS_DE_REACAO.filter((tipo: TipoDeReacao) => (quem?.[tipo] ?? []).length > 0)
  if (tipos.length === 0) return null
  return (
    <Cartao aria-label="Quem reagiu" titulo="Quem reagiu">
      {tipos.map((tipo) => (
        <p key={tipo}>
          {ROTULO_DA_REACAO[tipo]}: {(quem?.[tipo] ?? []).map((pessoa: Pessoa) => pessoa.nome).join(', ')}
        </p>
      ))}
    </Cartao>
  )
}

function ItemDoComentario({
  comentario,
  aoMudar,
}: {
  comentario: Comentario
  aoMudar: (novo: Comentario) => void
}) {
  const { usuario } = useSessao()
  const [editando, definirEditando] = useState(false)
  const [texto, definirTexto] = useState(comentario.texto)
  const [motivo, definirMotivo] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const { enviando, travar } = useTravaDeEnvio()
  const daEdicao = useProtecao(enviando, editando)
  const doMotivo = useProtecao(enviando)
  const chave = useChaveDeEnvio()
  const campos = errosPorCampo(erro)
  const oculto = comentario.situacao === 'OCULTO'
  const meu = usuario?.id === comentario.autor.id
  const pode = (acao: string) => comentario.acoes.includes(acao as never)

  function executar(acao: () => Promise<Comentario>) {
    return travar(async () => {
      definirErro(null)
      try {
        aoMudar(await acao())
        definirEditando(false)
        definirMotivo('')
        doMotivo.terminou()
      } catch (e) {
        definirErro(e)
      }
    })
  }

  function salvar(formulario: FormEvent) {
    formulario.preventDefault()
    void executar(() => comunicacao.editarComentario(chave, comentario.id, texto))
  }

  function ocultar(formulario: FormEvent) {
    formulario.preventDefault()
    void executar(() => comunicacao.ocultarComentario(comentario.id, meu ? '' : motivo))
  }

  return (
    <li
      aria-label={`Comentário de ${comentario.autor.nome}`}
      className={oculto ? 'comentario comentario-oculto' : 'comentario'}
    >
      <p className="ajuda">
        {comentario.autor.nome}&nbsp;· {dataEHora.format(new Date(comentario.criado_em))}
        {comentario.editado ? '\u00a0· editado' : ''}
        {oculto && (
          <>
            {'\u00a0· '}
            <SeloDeSituacao tom="neutro">Oculto</SeloDeSituacao>
          </>
        )}
      </p>
      {editando ? (
        <form aria-label="Edição do comentário" onSubmit={salvar} onChange={daEdicao.aoPreencher}>
          <AreaDeTexto rotulo="Editar comentário" value={texto} erros={campos.texto} aoMudar={definirTexto} />
          <div className="grupo-opcoes">
            <Botao type="submit" variante="primario" tamanho="pequeno" disabled={enviando}>
              Salvar
            </Botao>
            <Botao
              type="button"
              variante="secundario"
              tamanho="pequeno"
              onClick={() => definirEditando(false)}
            >
              Cancelar
            </Botao>
          </div>
        </form>
      ) : (
        <TextoLivre texto={comentario.texto} />
      )}
      {oculto && comentario.oculto?.motivo && (
        <p className="ajuda">Motivo: {comentario.oculto.motivo}</p>
      )}
      <div className="grupo-opcoes">
        {pode('editar_comentario') && !editando && (
          <Botao
            type="button"
            variante="secundario"
            tamanho="pequeno"
            onClick={() => {
              // Sempre do texto atual: o que se abandonou em "Cancelar" não volta.
              definirTexto(comentario.texto)
              definirEditando(true)
            }}
          >
            Editar
          </Botao>
        )}
        {pode('ocultar_comentario') &&
          (meu ? (
            <Botao
              type="button"
              variante="perigo"
              tamanho="pequeno"
              onClick={() => void executar(() => comunicacao.ocultarComentario(comentario.id, ''))}
            >
              Ocultar
            </Botao>
          ) : (
            <form aria-label="Ocultar comentário" onSubmit={ocultar} onChange={doMotivo.aoPreencher}>
              <Campo
                rotulo="Motivo da ocultação"
                value={motivo}
                erros={campos.motivo}
                aoMudar={definirMotivo}
              />
              <div>
                <Botao type="submit" variante="perigo" tamanho="pequeno">
                  Ocultar
                </Botao>
              </div>
            </form>
          ))}
        {pode('reexibir_comentario') && (
          <Botao
            type="button"
            variante="secundario"
            tamanho="pequeno"
            onClick={() => void executar(() => comunicacao.reexibirComentario(comentario.id))}
          >
            Reexibir
          </Botao>
        )}
      </div>
      <Alerta>{erro && !Object.keys(campos).length ? mensagemDoErro(erro) : null}</Alerta>
    </li>
  )
}

function Comentarios({ comunicado }: { comunicado: Comunicado }) {
  const { carregando, falha, carregarMais } = useCarregarMais(comunicado.id)
  const [itens, definirItens] = useState<Comentario[]>([])
  const [temMais, definirTemMais] = useState(false)
  // Os que a pessoa acabou de mandar ficam no fim: não servem de ponto de partida para a página seguinte.
  const [enviados, definirEnviados] = useState<string[]>([])
  const [lidos, definirLidos] = useState(false)
  const [falhaDaLista, definirFalhaDaLista] = useState<unknown>(null)
  const [tentativa, definirTentativa] = useState(0)
  const [texto, definirTexto] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const { enviando, travar } = useTravaDeEnvio()
  const protecao = useProtecao(enviando)
  const chave = useChaveDeEnvio()
  const campos = errosPorCampo(erro)

  useEffect(() => {
    let vivo = true
    comunicacao
      .comentarios(comunicado.id)
      .then((pagina) => {
        if (!vivo) return
        // O que já está na tela veio de uma ação, depois de a lista ser pedida: é mais novo que ela.
        definirItens((atuais) => [
          ...pagina.itens.filter((item) => !atuais.some((atual) => atual.id === item.id)),
          ...atuais,
        ])
        definirTemMais(pagina.tem_mais)
        definirLidos(true)
      })
      .catch((e: unknown) => vivo && definirFalhaDaLista(e))
    return () => {
      vivo = false
    }
  }, [comunicado.id, tentativa])

  function tentarDeNovo() {
    definirFalhaDaLista(null)
    definirTentativa((atual) => atual + 1)
  }

  function carregarSeguinte() {
    const ultimo = itens.findLast((item) => !enviados.includes(item.id))
    if (!ultimo) return
    carregarMais(
      () => comunicacao.comentarios(comunicado.id, ultimo.id),
      (pagina) => {
        const daPagina = new Set(pagina.itens.map((item) => item.id))
        definirItens((atuais) => {
          const corte = atuais.findIndex((atual) => atual.id === ultimo.id) + 1
          // O enviado que também vem na página fica uma vez só, no lugar dela.
          const depois = atuais.slice(corte).filter((atual) => !daPagina.has(atual.id))
          return [...atuais.slice(0, corte), ...pagina.itens, ...depois]
        })
        definirEnviados((atuais) => atuais.filter((id) => !daPagina.has(id)))
        definirTemMais(pagina.tem_mais)
      },
    )
  }

  async function comentar() {
    definirErro(null)
    try {
      const novo = await comunicacao.comentar(chave, comunicado.id, texto)
      definirItens((atuais) => [...atuais.filter((item) => item.id !== novo.id), novo])
      definirEnviados((atuais) => [...atuais, novo.id])
      definirTexto('')
      protecao.terminou()
    } catch (e) {
      definirErro(e)
    }
  }

  function enviar(formulario: FormEvent) {
    formulario.preventDefault()
    void travar(comentar)
  }

  function substituir(novo: Comentario) {
    definirItens((atuais) => atuais.map((item) => (item.id === novo.id ? novo : item)))
  }

  return (
    <Cartao aria-label="Comentários" titulo="Comentários">
      {falhaDaLista ? (
        <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDoErro(falhaDaLista)}</FalhaComNovaTentativa>
      ) : null}
      {lidos && itens.length === 0 && <p className="ajuda">Nenhum comentário ainda.</p>}
      <ul className="lista-limpa">
        {itens.map((item) => (
          <ItemDoComentario key={item.id} comentario={item} aoMudar={substituir} />
        ))}
      </ul>
      <MaisDaLista
        temMais={temMais}
        carregando={carregando}
        falha={falha}
        aoCarregar={carregarSeguinte}
        rotulo="Carregar mais comentários"
      />
      {comunicado.acoes.includes('comentar') && (
        <form aria-label="Novo comentário" onSubmit={enviar} onChange={protecao.aoPreencher}>
          <AreaDeTexto rotulo="Seu comentário" value={texto} erros={campos.texto} aoMudar={definirTexto} />
          <div>
            <Botao type="submit" variante="primario" disabled={enviando}>
              Comentar
            </Botao>
          </div>
        </form>
      )}
      <Alerta>{erro && !Object.keys(campos).length ? mensagemDoErro(erro) : null}</Alerta>
    </Cartao>
  )
}

const VOLTAR = { para: '/feed', texto: 'Voltar ao feed' }

/** O comunicado, as reações com quem reagiu, os comentários e as ações de `acoes`. */
export function DetalheDoComunicado() {
  const { id = '' } = useParams()
  const [comunicado, definirComunicado] = useState<Comunicado | null>(null)
  const [motivo, definirMotivo] = useState('')
  const protecao = useProtecao()
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()
  const campos = errosPorCampo(erro)

  useEffect(() => {
    let vivo = true
    comunicacao
      .detalhe(id)
      .then((dados) => vivo && definirComunicado(dados))
      .catch((e: unknown) => vivo && definirErro(e))
    return () => {
      vivo = false
    }
  }, [id, tentativa, definirErro])

  if (!comunicado) {
    // A API não diz se ele foi retirado ou se nunca existiu.
    const retirado = erro instanceof ApiError && erro.code === 'NOT_FOUND'
    return (
      <Pagina titulo="Comunicado" voltar={VOLTAR}>
        <CargaDoItem
          falha={erro}
          aoTentar={tentarDeNovo}
          complemento={retirado ? 'Este comunicado pode ter sido retirado do ar.' : undefined}
        />
      </Pagina>
    )
  }

  const pode = (acao: string) => comunicado.acoes.includes(acao as never)

  async function executar(acao: () => Promise<Comunicado>) {
    definirErro(null)
    try {
      definirComunicado(await acao())
      definirMotivo('')
      protecao.terminou()
    } catch (e) {
      definirErro(e)
    }
  }

  function despublicar(formulario: FormEvent) {
    formulario.preventDefault()
    void executar(() => comunicacao.despublicar(id, motivo))
  }

  return (
    <Pagina
      titulo={comunicado.titulo}
      voltar={VOLTAR}
      acoes={
        pode('editar_comunicado') ? (
          <LinkBotao to={`/feed/${comunicado.id}/editar`}>Editar comunicado</LinkBotao>
        ) : undefined
      }
    >
      <Cartao>
        <p className="ajuda">
          {TIPO_DE_COMUNICADO[comunicado.tipo] ?? comunicado.tipo}&nbsp;·{' '}
          {comunicado.autor.nome}&nbsp;·{' '}
          {dataEHora.format(new Date(comunicado.publicado_em))}
          {comunicado.editado ? '\u00a0· editado' : ''}
          {comunicado.fixado ? '\u00a0· fixado' : ''}
        </p>
        {comunicado.despublicado && (
          <p className="alerta">
            Despublicado por {comunicado.despublicado.por?.nome ?? 'alguém'}:{' '}
            {comunicado.despublicado.motivo}
          </p>
        )}
        <TextoLivre texto={comunicado.texto} />
        <DocumentosLigados documentos={comunicado.documentos} />
        <Reacoes comunicado={comunicado} aoMudar={definirComunicado} />
      </Cartao>
      <QuemReagiu comunicado={comunicado} />
      <Alerta>{erro && !Object.keys(campos).length ? mensagemDoErro(erro) : null}</Alerta>
      {(pode('fixar') || pode('desafixar') || pode('republicar') || pode('despublicar')) && (
        <Cartao titulo="Ações">
          <div className="grupo-opcoes">
            {pode('fixar') && (
              <Botao
                type="button"
                variante="secundario"
                onClick={() => void executar(() => comunicacao.fixar(id))}
              >
                Fixar
              </Botao>
            )}
            {pode('desafixar') && (
              <Botao
                type="button"
                variante="secundario"
                onClick={() => void executar(() => comunicacao.desafixar(id))}
              >
                Desafixar
              </Botao>
            )}
            {pode('republicar') && (
              <Botao
                type="button"
                variante="secundario"
                onClick={() => void executar(() => comunicacao.republicar(id))}
              >
                Republicar
              </Botao>
            )}
          </div>
          {pode('despublicar') && (
            <form
              aria-label="Despublicar comunicado"
              onSubmit={despublicar}
              onChange={protecao.aoPreencher}
            >
              <Campo rotulo="Motivo" value={motivo} erros={campos.motivo} aoMudar={definirMotivo} />
              <div>
                <Botao type="submit" variante="perigo">
                  Despublicar
                </Botao>
              </div>
            </form>
          )}
        </Cartao>
      )}
      <Comentarios key={comunicado.id} comunicado={comunicado} />
    </Pagina>
  )
}
