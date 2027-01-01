import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  comunicacao,
  enderecoDoArquivo,
  type CategoriaDeDocumento,
  type Documento,
  type FiltrosDeDocumentos,
} from '../api/comunicacao'
import { CampoDeBusca, ResultadoDaBusca } from '../CampoDeBusca'
import { CampoDeData } from '../CampoDeData'
import {
  Alerta,
  AreaDeTexto,
  Campo,
  FalhaComNovaTentativa,
  Pagina,
  Selecao,
  SelecaoDeFiltro,
} from '../componentes'
import { FalhaDasOpcoes } from '../FalhaDasOpcoes'
import { dataCurta, hoje } from '../formatos'
import {
  SITUACAO_DO_DOCUMENTO,
  TIPO_DE_DOCUMENTO,
  errosPorCampo,
  mensagemDoErro,
  mensagemDosErros,
} from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { useSessao } from '../sessao'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import {
  COMUNICACAO_ENVIAR_DOCUMENTOS,
  COMUNICACAO_REGISTRAR_ATAS,
  temPermissao,
  useMinhasDaMoldura,
} from '../useMinhas'
import { useOpcoes } from '../useOpcoes'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { BarraDeFiltros, Botao, Cartao } from '../ui'
import { TextoLivre } from './apoioFeed'
import { MaisDaLista } from '../MaisDaLista'
import { useCarregarMais } from '../useCarregarMais'
import { useErroDaLista } from '../useErroDaLista'
import { lerFiltros, useFiltroDaUrl } from '../useFiltroDaUrl'
import { useLugarNaLista } from '../useLugarNaLista'

const TAMANHO_DO_TITULO = 120
const TIPOS_DE_ARQUIVO = '.pdf,.png,.jpg,.jpeg,.webp'

/** O documento fica visível a todos os diretores com cargo: o aviso vem antes do campo de arquivo. */
function AvisoDeDadoPessoal() {
  return (
    <p className="aviso-de-dado-pessoal">
      Este documento ficará visível a todos os diretores. Não envie dado pessoal desnecessário.
    </p>
  )
}

function CampoDeArquivo({
  erros,
  aoEscolher,
}: {
  erros?: string[]
  aoEscolher: (arquivo: File | null) => void
}) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>Arquivo</label>
      <input
        id={id}
        type="file"
        accept={TIPOS_DE_ARQUIVO}
        onChange={(evento) => aoEscolher(evento.target.files?.[0] ?? null)}
        aria-invalid={!!erros?.length}
      />
      {erros?.map((mensagem) => (
        <p key={mensagem} className="erro-de-campo">
          {mensagem}
        </p>
      ))}
    </div>
  )
}

function FormularioDeEnvio({ categorias }: { categorias: CategoriaDeDocumento[] }) {
  const navegar = useNavigate()
  const [titulo, definirTitulo] = useState('')
  const [descricao, definirDescricao] = useState('')
  const [categoriaId, definirCategoriaId] = useState('')
  const [arquivo, definirArquivo] = useState<File | null>(null)
  const [erro, definirErro] = useState<unknown>(null)
  const { enviando, travar } = useTravaDeEnvio()
  const protecao = useProtecao(enviando)
  const chave = useChaveDeEnvio()
  const campos = errosPorCampo(erro)

  async function criar() {
    definirErro(null)
    try {
      const criado = await comunicacao.enviarDocumento(chave, {
        titulo,
        descricao,
        categoria_id: categoriaId,
        arquivo,
      })
      protecao.terminou()
      void navegar(`/documentos/${criado.id}`)
    } catch (e) {
      definirErro(e)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void travar(criar)
  }

  return (
    <Cartao>
      <form aria-label="Enviar documento" onSubmit={enviar} onChange={protecao.aoPreencher}>
        <h2 className="ds-cartao-titulo">Enviar documento</h2>
        <Campo rotulo="Título" value={titulo} erros={campos.titulo} aoMudar={definirTitulo} />
        <AreaDeTexto
          rotulo="Descrição"
          value={descricao}
          erros={campos.descricao}
          aoMudar={definirDescricao}
        />
        <Selecao rotulo="Categoria" value={categoriaId} aoMudar={definirCategoriaId}>
          <option value="">Escolha</option>
          {categorias.map((categoria) => (
            <option key={categoria.id} value={categoria.id}>
              {categoria.nome}
            </option>
          ))}
        </Selecao>
        {campos.categoria_id?.map((mensagem) => (
          <p key={mensagem} className="erro-de-campo">
            {mensagem}
          </p>
        ))}
        <AvisoDeDadoPessoal />
        <CampoDeArquivo erros={campos.arquivo} aoEscolher={definirArquivo} />
        <Alerta>{erro && !Object.keys(campos).length ? mensagemDoErro(erro) : null}</Alerta>
        <div>
          <Botao type="submit" variante="primario" disabled={enviando}>
            Enviar documento
          </Botao>
        </div>
      </form>
    </Cartao>
  )
}

function FormularioDeAta() {
  const navegar = useNavigate()
  const [titulo, definirTitulo] = useState('')
  const [descricao, definirDescricao] = useState('')
  const [data, definirData] = useState('')
  const [arquivo, definirArquivo] = useState<File | null>(null)
  const [erro, definirErro] = useState<unknown>(null)
  const { enviando, travar } = useTravaDeEnvio()
  const protecao = useProtecao(enviando)
  const chave = useChaveDeEnvio()
  const campos = errosPorCampo(erro)

  async function criar() {
    definirErro(null)
    try {
      const criada = await comunicacao.registrarAta(chave, {
        titulo,
        descricao,
        data_da_reuniao: data,
        arquivo,
      })
      protecao.terminou()
      void navegar(`/documentos/${criada.id}`)
    } catch (e) {
      definirErro(e)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void travar(criar)
  }

  return (
    <Cartao>
      <form aria-label="Registrar ata" onSubmit={enviar} onChange={protecao.aoPreencher}>
        <h2 className="ds-cartao-titulo">Registrar ata</h2>
        <Campo rotulo="Título" value={titulo} erros={campos.titulo} aoMudar={definirTitulo} />
        <AreaDeTexto
          rotulo="Descrição"
          value={descricao}
          erros={campos.descricao}
          aoMudar={definirDescricao}
        />
        <CampoDeData
          rotulo="Data da reunião"
          max={hoje()}
          value={data}
          erros={campos.data_da_reuniao}
          aoMudar={definirData}
        />
        <AvisoDeDadoPessoal />
        <CampoDeArquivo erros={campos.arquivo} aoEscolher={definirArquivo} />
        <Alerta>{erro && !Object.keys(campos).length ? mensagemDoErro(erro) : null}</Alerta>
        <div>
          <Botao type="submit" variante="primario" disabled={enviando}>
            Registrar ata
          </Botao>
        </div>
      </form>
    </Cartao>
  )
}

function ItemDoDocumento({ documento }: { documento: Documento }) {
  const origem = documento.categoria
    ? documento.categoria.nome
    : `reunião de ${dataCurta(documento.data_da_reuniao)}`
  return (
    <article aria-label={documento.titulo} className="item-do-feed">
      <h2>
        <Link to={`/documentos/${documento.id}`}>{documento.titulo}</Link>
      </h2>
      <p className="ajuda">
        {TIPO_DE_DOCUMENTO[documento.tipo] ?? documento.tipo}&nbsp;· {origem}&nbsp;· versão{' '}
        {documento.versao_atual}&nbsp;· enviado por {documento.enviado_por.nome}&nbsp;·{' '}
        {SITUACAO_DO_DOCUMENTO[documento.situacao]}
      </p>
      {documento.descricao && <TextoLivre texto={documento.descricao} />}
      <div>
        <a className="ds-botao ds-botao--secundario ds-botao--pequeno" href={enderecoDoArquivo(documento.id)}>
          Baixar
        </a>
      </div>
    </article>
  )
}

function filtrosDaUrl(parametros: URLSearchParams): FiltrosDeDocumentos {
  const ler = lerFiltros(parametros)
  return {
    ...ler.ids('categoria_id'),
    ...ler.codigo('tipo', TIPO_DE_DOCUMENTO),
    ...ler.texto('titulo', TAMANHO_DO_TITULO),
    ...ler.marcados('arquivados'),
  }
}

const buscarCategorias = () => comunicacao.categorias()

/** A aba de documentos, com filtros por categoria, tipo, título e arquivados. */
export function Documentos() {
  const { usuario } = useSessao()
  const { detalhe } = useMinhasDaMoldura()
  const [filtros, definirFiltros] = useFiltroDaUrl(filtrosDaUrl)
  const [itens, definirItens] = useState<Documento[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregado, definirCarregado] = useState(false)
  const asCategorias = useOpcoes(buscarCategorias)
  const categorias = asCategorias.dados ?? []
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()
  const admin = !!usuario?.admin
  const podeEnviar = admin || temPermissao(detalhe, COMUNICACAO_ENVIAR_DOCUMENTOS)
  const podeRegistrarAta = admin || temPermissao(detalhe, COMUNICACAO_REGISTRAR_ATAS)

  useEffect(() => {
    let vivo = true
    comunicacao
      .documentos(filtros)
      .then((pagina) => {
        if (!vivo) return
        definirItens(pagina.itens)
        definirTemMais(pagina.tem_mais)
        definirCarregado(true)
        definirErro(null)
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
      () => comunicacao.documentos({ ...filtros, antes: ultimo.id }),
      (pagina) => {
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
        definirErro(null)
      },
    )
  }
  useLugarNaLista({ itens: itens.length, temMais, carregando, carregarSeguinte })

  const ativos = [
    filtros.categoria_id,
    filtros.tipo,
    filtros.titulo,
    filtros.arquivados,
  ].filter(Boolean).length

  return (
    <Pagina titulo="Documentos">
      <BarraDeFiltros ativos={ativos}>
        <SelecaoDeFiltro
          rotulo="Categoria"
          opcoes={categorias}
          valor={filtros.categoria_id}
          aoMudar={(categoria_id) => definirFiltros({ ...filtros, categoria_id })}
        />
        <Selecao
          rotulo="Tipo"
          value={filtros.tipo ?? ''}
          aoMudar={(tipo) => definirFiltros({ ...filtros, tipo })}
        >
          <option value="">Todos</option>
          {Object.entries(TIPO_DE_DOCUMENTO).map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </Selecao>
        <CampoDeBusca
          rotulo="Título"
          valor={filtros.titulo ?? ''}
          maxLength={TAMANHO_DO_TITULO}
          aoBuscar={(titulo) => definirFiltros({ ...filtros, titulo })}
        />
        <label className="opcao">
          <input
            type="checkbox"
            checked={!!filtros.arquivados}
            onChange={(evento) => definirFiltros({ ...filtros, arquivados: evento.target.checked })}
          />
          Arquivados
        </label>
      </BarraDeFiltros>
      <FalhaDasOpcoes opcoes={asCategorias} frase="Não foi possível carregar as categorias." />
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erro)}</FalhaComNovaTentativa>
      <ResultadoDaBusca
        busca={filtros.titulo}
        quantos={itens.length}
        temMais={temMais}
        pronta={carregado}
        vazio="Nenhum documento encontrado."
        filtros={filtros}
        aoLimpar={() => definirFiltros({})}
        orientacao={
          podeEnviar
            ? 'Envie o primeiro no formulário desta página.'
            : 'Os documentos e as atas do clube aparecem aqui.'
        }
      />
      {itens.map((documento) => (
        <ItemDoDocumento key={documento.id} documento={documento} />
      ))}
      <MaisDaLista
        temMais={temMais}
        carregando={carregando}
        falha={falha}
        aoCarregar={carregarSeguinte}
      />
      {(podeEnviar || podeRegistrarAta) && (
        <div className="dash-duas-colunas">
          {podeEnviar && <FormularioDeEnvio categorias={categorias} />}
          {podeRegistrarAta && <FormularioDeAta />}
        </div>
      )}
    </Pagina>
  )
}
