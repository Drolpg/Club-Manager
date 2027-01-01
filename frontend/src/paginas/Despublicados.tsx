import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { comunicacao, type Comunicado } from '../api/comunicacao'
import { Alerta, FalhaComNovaTentativa, Pagina } from '../componentes'
import { dataEHora } from '../formatos'
import { TIPO_DE_COMUNICADO, mensagemDoErro, mensagemDosErros } from '../mensagens'
import { Botao, EstadoVazio } from '../ui'
import { MaisDaLista } from '../MaisDaLista'
import { useCarregarMais } from '../useCarregarMais'
import { useErroDaLista } from '../useErroDaLista'
import { DocumentosLigados, TextoLivre } from './apoioFeed'

/** Os despublicados que o ator pode ver, com o motivo, e a ação de republicar (só o que `acoes` autoriza). */
export function Despublicados() {
  const [itens, definirItens] = useState<Comunicado[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregado, definirCarregado] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)
  const { erro: erroDaCarga, definirErro: definirErroDaCarga, tentativa, tentarDeNovo } = useErroDaLista()
  const { carregando, falha, carregarMais } = useCarregarMais('')

  useEffect(() => {
    let vivo = true
    comunicacao
      .despublicados()
      .then((pagina) => {
        if (!vivo) return
        definirItens(pagina.itens)
        definirTemMais(pagina.tem_mais)
        definirCarregado(true)
      })
      .catch((e: unknown) => vivo && definirErroDaCarga(e))
    return () => {
      vivo = false
    }
  }, [tentativa, definirErroDaCarga])

  function carregarSeguinte() {
    const ultimo = itens.at(-1)
    if (!ultimo) return
    carregarMais(
      () => comunicacao.despublicados(ultimo.id),
      (pagina) => {
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
      },
    )
  }

  async function republicar(id: string) {
    definirErro(null)
    try {
      await comunicacao.republicar(id)
      definirItens((atuais) => atuais.filter((item) => item.id !== id))
    } catch (e) {
      definirErro(e)
    }
  }

  return (
    <Pagina
      titulo="Comunicados despublicados"
      voltar={{ para: '/feed', texto: 'Voltar ao feed' }}
    >
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erroDaCarga)}</FalhaComNovaTentativa>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      {carregado && itens.length === 0 && (
        <EstadoVazio>Nenhum comunicado despublicado.</EstadoVazio>
      )}
      {itens.map((comunicado) => (
        <article key={comunicado.id} aria-label={comunicado.titulo} className="item-do-feed">
          <h2>
            <Link to={`/feed/${comunicado.id}`}>{comunicado.titulo}</Link>
          </h2>
          <p className="ajuda">
            {TIPO_DE_COMUNICADO[comunicado.tipo] ?? comunicado.tipo}&nbsp;· {comunicado.autor.nome}
          </p>
          <TextoLivre texto={comunicado.texto} />
          <DocumentosLigados documentos={comunicado.documentos} />
          {comunicado.despublicado && (
            <p>
              Despublicado por {comunicado.despublicado.por?.nome ?? 'alguém'}
              {comunicado.despublicado.em
                ? ` em ${dataEHora.format(new Date(comunicado.despublicado.em))}`
                : ''}
              : {comunicado.despublicado.motivo}
            </p>
          )}
          {comunicado.acoes.includes('republicar') && (
            <div>
              <Botao
                type="button"
                variante="secundario"
                tamanho="pequeno"
                onClick={() => void republicar(comunicado.id)}
              >
                Republicar
              </Botao>
            </div>
          )}
        </article>
      ))}
      <MaisDaLista
        temMais={temMais}
        carregando={carregando}
        falha={falha}
        aoCarregar={carregarSeguinte}
      />
    </Pagina>
  )
}
