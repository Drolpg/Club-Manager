import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { comunicacao, type Comunicado, type FiltrosDoFeed, type TipoDeComunicado } from '../api/comunicacao'
import { BuscaDaLista, ResultadoDaBusca } from '../CampoDeBusca'
import { FalhaComNovaTentativa, Pagina, Selecao } from '../componentes'
import { dataEHora } from '../formatos'
import { TIPO_DE_COMUNICADO, mensagemDosErros } from '../mensagens'
import { useSessao } from '../sessao'
import { COMUNICACAO_GERENCIAR, COMUNICACAO_PUBLICAR, temPermissao, useMinhasDaMoldura } from '../useMinhas'
import { BarraDeFiltros, LinkBotao } from '../ui'
import { MaisDaLista } from '../MaisDaLista'
import { useCarregarMais } from '../useCarregarMais'
import { useErroDaLista } from '../useErroDaLista'
import { lerFiltros, useFiltroDaUrl } from '../useFiltroDaUrl'
import { useLugarNaLista } from '../useLugarNaLista'
import { DocumentosLigados, Reacoes, Rodape, TextoLivre } from './apoioFeed'

export function ItemDoFeed({ inicial }: { inicial: Comunicado }) {
  const [comunicado, definirComunicado] = useState(inicial)
  return (
    <article aria-label={comunicado.titulo} className="item-do-feed">
      <h2>
        <Link to={`/feed/${comunicado.id}`}>{comunicado.titulo}</Link>
      </h2>
      <p className="ajuda">
        {TIPO_DE_COMUNICADO[comunicado.tipo] ?? comunicado.tipo}&nbsp;· {comunicado.autor.nome}&nbsp;·{' '}
        {dataEHora.format(new Date(comunicado.publicado_em))}
        {comunicado.editado ? '\u00a0· editado' : ''}
      </p>
      <TextoLivre texto={comunicado.texto} />
      <DocumentosLigados documentos={comunicado.documentos} />
      <Reacoes comunicado={comunicado} aoMudar={definirComunicado} />
      <Rodape comunicado={comunicado} />
    </article>
  )
}

function filtrosDaUrl(parametros: URLSearchParams): FiltrosDoFeed {
  const ler = lerFiltros(parametros)
  return {
    ...ler.busca(),
    ...ler.codigo<'tipo', TipoDeComunicado>('tipo', TIPO_DE_COMUNICADO as Record<TipoDeComunicado, string>),
  }
}

/** Os fixados no topo (só na primeira página) e os demais, do mais novo ao mais antigo. */
export function Feed() {
  const { usuario } = useSessao()
  const { detalhe } = useMinhasDaMoldura()
  const [filtros, definirFiltros] = useFiltroDaUrl(filtrosDaUrl)
  const [fixados, definirFixados] = useState<Comunicado[]>([])
  const [itens, definirItens] = useState<Comunicado[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregado, definirCarregado] = useState(false)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()

  useEffect(() => {
    let vivo = true
    comunicacao
      .feed(filtros)
      .then((pagina) => {
        if (!vivo) return
        definirFixados(pagina.fixados)
        definirItens(pagina.itens)
        definirTemMais(pagina.tem_mais)
        definirErro(null)
        definirCarregado(true)
      })
      .catch((e: unknown) => vivo && definirErro(e))
    return () => {
      vivo = false
      // A lista na tela ainda é a anterior: o cursor dela não serve à consulta nova.
      definirTemMais(false)
      definirCarregado(false)
    }
  }, [filtros, tentativa, definirErro])

  const { carregando, falha, carregarMais } = useCarregarMais(JSON.stringify(filtros))

  function carregarSeguinte() {
    const ultimo = itens.at(-1)
    if (!ultimo) return
    carregarMais(
      () => comunicacao.feed(filtros, ultimo.id),
      (pagina) => {
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
      },
    )
  }
  useLugarNaLista({ itens: itens.length, temMais, carregando, carregarSeguinte })

  // Quem publica ou gerencia pode ter comunicado despublicado a ver; a API devolve só os que o ator vê.
  const veDespublicados =
    !!usuario?.admin ||
    temPermissao(detalhe, COMUNICACAO_PUBLICAR) ||
    temPermissao(detalhe, COMUNICACAO_GERENCIAR)

  return (
    <Pagina
      titulo="Feed"
      acoes={veDespublicados ? <LinkBotao to="/feed/despublicados">Despublicados</LinkBotao> : undefined}
    >
      <BarraDeFiltros ativos={[filtros.busca, filtros.tipo].filter(Boolean).length}>
        <BuscaDaLista
          rotulo="Buscar por título ou texto"
          valor={filtros.busca}
          aoBuscar={(busca) => definirFiltros({ ...filtros, busca })}
        />
        <Selecao
          rotulo="Tipo"
          value={filtros.tipo ?? ''}
          aoMudar={(tipo) => definirFiltros({ ...filtros, tipo: (tipo || undefined) as TipoDeComunicado })}
        >
          <option value="">Todos</option>
          {Object.entries(TIPO_DE_COMUNICADO).map(([codigo, rotulo]) => (
            <option key={codigo} value={codigo}>
              {rotulo}
            </option>
          ))}
        </Selecao>
      </BarraDeFiltros>
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erro)}</FalhaComNovaTentativa>
      <ResultadoDaBusca
        busca={filtros.busca}
        quantos={fixados.length + itens.length}
        temMais={temMais}
        pronta={carregado}
        vazio={filtros.tipo ? 'Nenhum comunicado deste tipo.' : 'Nenhum comunicado publicado ainda.'}
        filtros={filtros}
        aoLimpar={() => definirFiltros({})}
        orientacao="Os comunicados da diretoria aparecem aqui."
      />
      {fixados.length > 0 && (
        <section aria-label="Fixados" className="pilha">
          <h2>Fixados</h2>
          {fixados.map((comunicado) => (
            <ItemDoFeed key={comunicado.id} inicial={comunicado} />
          ))}
        </section>
      )}
      {itens.map((comunicado) => (
        <ItemDoFeed key={comunicado.id} inicial={comunicado} />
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
