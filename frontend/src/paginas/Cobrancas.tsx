import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import {
  PERM_COBRANCAS_CRIAR,
  financeiro,
  type Categoria,
  type ChavePix,
  type CobrancaItem,
  type FiltrosCobrancas,
  type PessoaFinanceira,
} from '../api/financeiro'
import { BuscaDaLista, ResultadoDaBusca } from '../CampoDeBusca'
import { Alerta, Campo, FalhaComNovaTentativa, Pagina, Selecao, SelecaoDeFiltro } from '../componentes'
import { dataCurta, reais, valorParaApi, vezes } from '../formatos'
import { SITUACAO_DA_COBRANCA, errosPorCampo, mensagemDoErro, mensagemDosErros } from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { tomDaSituacao } from '../situacoes'
import {
  BarraDeFiltros,
  Botao,
  CabecalhoDaTabela,
  Cartao,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  LinhaDaTabela,
  SeloDeSituacao,
  Tabela,
  TabelaDados,
} from '../ui'
import { MaisDaLista } from '../MaisDaLista'
import { useConfirmacao } from '../useConfirmacao'
import { useCarregarMais } from '../useCarregarMais'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { usePessoasParaEscolher, usePodeFinanceiro } from '../useFinanceiro'
import { lerFiltros, useFiltroDaUrl } from '../useFiltroDaUrl'
import { useLugarNaLista } from '../useLugarNaLista'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { FiltroDePessoa, SeletorDePessoa, SeletorDePessoas } from './apoioFinanceiro'

function FormularioAvulso({
  categorias,
  chaves,
  pessoas,
  aoCriar,
}: {
  categorias: Categoria[]
  chaves: ChavePix[]
  pessoas: PessoaFinanceira[] | null
  aoCriar: () => void
}) {
  const [devedorId, definirDevedorId] = useState('')
  const [categoriaId, definirCategoriaId] = useState('')
  const [descricao, definirDescricao] = useState('')
  const [valor, definirValor] = useState('')
  const [vencimento, definirVencimento] = useState('')
  const [limite, definirLimite] = useState('30')
  const [chavePixId, definirChavePixId] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const [feito, definirFeito] = useState('')
  const chave = useChaveDeEnvio()
  const { enviando, travar } = useTravaDeEnvio()
  const protecao = useProtecao(enviando)
  const campos = errosPorCampo(erro)

  async function criar() {
    definirErro(null)
    definirFeito('')
    try {
      await financeiro.criarCobranca(chave, {
        devedor_id: devedorId,
        categoria_id: categoriaId,
        descricao,
        valor: valorParaApi(valor),
        vencimento,
        limite_de_inadimplencia: Number(limite) || 30,
        ...(chavePixId ? { chave_pix_id: chavePixId } : {}),
      })
      definirDescricao('')
      definirValor('')
      definirFeito('Cobrança criada.')
      protecao.terminou()
      aoCriar()
    } catch (falha) {
      definirErro(falha)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void travar(criar)
  }

  return (
    <form aria-label="Nova cobrança avulsa" onSubmit={enviar} onChange={protecao.aoPreencher}>
      <h2 className="ds-cartao-titulo">Nova cobrança avulsa</h2>
      <SeletorDePessoa
        rotulo="Devedor"
        pessoas={pessoas}
        valor={devedorId}
        aoMudar={definirDevedorId}
        erros={campos.devedor_id}
      />
      <Selecao
        rotulo="Categoria"
        value={categoriaId}
        aoMudar={definirCategoriaId}
        erros={campos.categoria_id}
      >
        <option value="">Escolha a categoria</option>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome}
          </option>
        ))}
      </Selecao>
      <Campo rotulo="Descrição" value={descricao} aoMudar={definirDescricao} erros={campos.descricao} />
      <Campo
        rotulo="Valor (R$)"
        inputMode="decimal"
        placeholder="0,00"
        value={valor}
        aoMudar={definirValor}
        erros={campos.valor}
      />
      <Campo
        rotulo="Vencimento"
        type="date"
        value={vencimento}
        aoMudar={definirVencimento}
        erros={campos.vencimento}
      />
      <Campo rotulo="Limite de inadimplência (dias)" type="number" value={limite} aoMudar={definirLimite} />
      <Selecao rotulo="Chave Pix (opcional)" value={chavePixId} aoMudar={definirChavePixId}>
        <option value="">Chave padrão do clube</option>
        {chaves.map((c) => (
          <option key={c.id} value={c.id}>
            {c.chave}
          </option>
        ))}
      </Selecao>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      <Alerta variante="ok">{feito}</Alerta>
      <div>
        <Botao type="submit" variante="primario" disabled={enviando}>
          Criar cobrança
        </Botao>
      </div>
    </form>
  )
}

function textoDoLote(pessoas: number, valor: string, teto: boolean): string {
  const quantas = `${teto ? 'até ' : ''}${pessoas} ${pessoas === 1 ? 'pessoa' : 'pessoas'}`
  const total = vezes(valor, pessoas)
  if (total === null) {
    return `Vai criar uma cobrança para ${quantas}. O valor digitado não deixa calcular o total: confira-o.`
  }
  return (
    `Vai criar uma cobrança de ${reais(valor)} para ${quantas}. ` +
    `Total: ${teto ? 'até ' : ''}${reais(total)}.`
  )
}

function FormularioLote({
  categorias,
  pessoas,
  aoCriar,
}: {
  categorias: Categoria[]
  pessoas: PessoaFinanceira[] | null
  aoCriar: () => void
}) {
  const [todos, definirTodos] = useState(false)
  const [devedorIds, definirDevedorIds] = useState<string[]>([])
  const [categoriaId, definirCategoriaId] = useState('')
  const [descricao, definirDescricao] = useState('')
  const [valor, definirValor] = useState('')
  const [vencimento, definirVencimento] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const [feito, definirFeito] = useState('')
  const chave = useChaveDeEnvio()
  const { enviando, travar } = useTravaDeEnvio()
  const protecao = useProtecao(enviando)
  const campos = errosPorCampo(erro)
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  async function criar() {
    definirErro(null)
    definirFeito('')
    try {
      const criadas = await financeiro.criarCobrancasEmLote(chave, {
        devedor_ids: todos ? [] : devedorIds,
        todos_ativos_com_cargo: todos,
        categoria_id: categoriaId,
        descricao,
        valor: valorParaApi(valor),
        vencimento,
        limite_de_inadimplencia: 30,
      })
      definirDescricao('')
      definirValor('')
      definirFeito(`Cobranças criadas: ${criadas.length}.`)
      protecao.terminou()
      aoCriar()
    } catch (falha) {
      definirErro(falha)
    }
  }

  /** Diz quantas pessoas, quanto cada uma e o total. Só a confirmação envia. */
  async function conferir() {
    definirErro(null)
    definirFeito('')
    try {
      // A lista da API junta os admins sem cargo, que o lote não cobra: para "todos", o número é um teto.
      const pessoasDoLote = todos
        ? (await financeiro.referenciasGastos()).diretores_ativos.length
        : devedorIds.length
      pedirConfirmacao({
        rotulo: 'Criar em lote',
        texto: textoDoLote(pessoasDoLote, valorParaApi(valor), todos),
        // A trava é a do formulário: o botão dele também fica parado durante o envio.
        acao: () => travar(criar),
      })
    } catch (falha) {
      definirErro(falha)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void travar(conferir)
  }

  return (
    <>
      <form aria-label="Cobrança em lote" onSubmit={enviar} onChange={protecao.aoPreencher}>
        <h2 className="ds-cartao-titulo">Cobrança em lote</h2>
        <label className="opcao">
          <input type="checkbox" checked={todos} onChange={(e) => definirTodos(e.target.checked)} />
          Todos os diretores ativos com cargo
        </label>
        {!todos && (
          <SeletorDePessoas
            rotulo="Devedores"
            pessoas={pessoas}
            selecionadas={devedorIds}
            aoMudar={definirDevedorIds}
            erros={campos.devedor_ids}
          />
        )}
        <Selecao
          rotulo="Categoria"
          value={categoriaId}
          aoMudar={definirCategoriaId}
          erros={campos.categoria_id}
        >
          <option value="">Escolha a categoria</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Selecao>
        <Campo rotulo="Descrição" value={descricao} aoMudar={definirDescricao} erros={campos.descricao} />
        <Campo
          rotulo="Valor (R$)"
          placeholder="0,00"
          inputMode="decimal"
          value={valor}
          aoMudar={definirValor}
          erros={campos.valor}
        />
        <Campo
          rotulo="Vencimento"
          type="date"
          value={vencimento}
          aoMudar={definirVencimento}
          erros={campos.vencimento}
        />
        <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
        <Alerta variante="ok">{feito}</Alerta>
        <div>
          <Botao
            type="submit"
            variante="primario"
            disabled={enviando || (!todos && devedorIds.length === 0)}
          >
            Criar em lote
          </Botao>
        </div>
      </form>
      {dialogo}
    </>
  )
}

function filtrosDaUrl(parametros: URLSearchParams): FiltrosCobrancas {
  const ler = lerFiltros(parametros)
  return {
    ...ler.codigo('situacao', SITUACAO_DA_COBRANCA),
    ...ler.ids('categoria_id', 'devedor_id'),
    ...ler.dias('de', 'ate'),
    ...ler.marcados('inadimplentes'),
    ...ler.busca(),
  }
}

/** Lista geral das cobranças do clube para gestão e criação (avulsa e em lote). */
export function Cobrancas() {
  const podeCriar = usePodeFinanceiro(PERM_COBRANCAS_CRIAR)
  const pessoas = usePessoasParaEscolher(podeCriar ? 'devedor' : 'filtro')
  // O Início abre esta tela já filtrada (`?inadimplentes=1` ou `?situacao=EM_VALIDACAO`).
  const [filtros, definirFiltros] = useFiltroDaUrl<FiltrosCobrancas>(filtrosDaUrl)
  const [categorias, definirCategorias] = useState<Categoria[]>([])
  const [chaves, definirChaves] = useState<ChavePix[]>([])
  const [listasQueFalharam, definirListasQueFalharam] = useState<string[]>([])
  const [tentativa, definirTentativa] = useState(0)
  const [itens, definirItens] = useState<CobrancaItem[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregada, definirCarregada] = useState(false)
  const [recarga, definirRecarga] = useState(0)
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    let vivo = true
    const falhou = (lista: string) => () => {
      if (vivo) definirListasQueFalharam((atuais) => [...atuais, lista])
    }
    financeiro.categorias({ natureza: 'ENTRADA' }).then(definirCategorias).catch(falhou('categorias'))
    financeiro.chavesPix().then(definirChaves).catch(falhou('chaves Pix'))
    return () => {
      vivo = false
    }
  }, [tentativa])

  function tentarDeNovo() {
    definirListasQueFalharam([])
    definirTentativa((atual) => atual + 1)
    if (pessoas.falhou) pessoas.tentarDeNovo()
  }

  function tentarALista() {
    definirErro(null)
    definirRecarga((r) => r + 1)
  }

  useEffect(() => {
    let vivo = true
    financeiro
      .cobrancas(filtros)
      .then((pagina) => {
        if (!vivo) return
        definirItens(pagina.itens)
        definirTemMais(pagina.tem_mais)
        definirErro(null)
        definirCarregada(true)
      })
      .catch((falha) => vivo && definirErro(falha))
    return () => {
      vivo = false
      // A lista na tela ainda é a anterior: o cursor dela não serve à consulta nova.
      definirTemMais(false)
      definirCarregada(false)
    }
  }, [filtros, recarga])

  const { carregando, falha, carregarMais } = useCarregarMais(JSON.stringify([filtros, recarga]))

  function carregarSeguinte() {
    const ultimo = itens[itens.length - 1]
    if (!ultimo) return
    carregarMais(
      () => financeiro.cobrancas({ ...filtros, antes: ultimo.id }),
      (pagina) => {
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
      },
    )
  }
  useLugarNaLista({ itens: itens.length, temMais, carregando, carregarSeguinte })

  // Chaves Pix e diretores só servem aos formulários de criar.
  const faltam = listasQueFalharam.filter((lista) => podeCriar || lista === 'categorias')
  if (pessoas.falhou) faltam.push('diretores')

  const ativos = [
    filtros.situacao,
    filtros.categoria_id,
    filtros.devedor_id,
    filtros.de,
    filtros.ate,
    filtros.inadimplentes,
    filtros.busca,
  ].filter(Boolean).length

  return (
    <Pagina titulo="Cobranças">
      <BarraDeFiltros rotulo="Filtrar cobranças" ativos={ativos}>
        <BuscaDaLista
          rotulo="Buscar por descrição"
          valor={filtros.busca}
          aoBuscar={(busca) => definirFiltros({ ...filtros, busca })}
        />
        <Selecao
          rotulo="Situação"
          value={filtros.situacao ?? ''}
          aoMudar={(situacao) => definirFiltros({ ...filtros, situacao: situacao || undefined })}
        >
          <option value="">Todas</option>
          {Object.entries(SITUACAO_DA_COBRANCA).map(([codigo, rotulo]) => (
            <option key={codigo} value={codigo}>
              {rotulo}
            </option>
          ))}
        </Selecao>
        <SelecaoDeFiltro
          rotulo="Categoria"
          opcoes={categorias}
          valor={filtros.categoria_id}
          aoMudar={(categoria_id) => definirFiltros({ ...filtros, categoria_id })}
        />
        <FiltroDePessoa
          pessoas={pessoas.itens}
          valor={filtros.devedor_id}
          aoMudar={(devedor_id) => definirFiltros({ ...filtros, devedor_id })}
        />
        <Campo
          rotulo="De"
          type="date"
          value={filtros.de ?? ''}
          aoMudar={(de) => definirFiltros({ ...filtros, de: de || undefined })}
        />
        <Campo
          rotulo="Até"
          type="date"
          value={filtros.ate ?? ''}
          aoMudar={(ate) => definirFiltros({ ...filtros, ate: ate || undefined })}
        />
        <label className="opcao">
          <input
            type="checkbox"
            checked={!!filtros.inadimplentes}
            onChange={(e) => definirFiltros({ ...filtros, inadimplentes: e.target.checked || undefined })}
          />
          Só inadimplentes
        </label>
      </BarraDeFiltros>
      {faltam.length > 0 && (
        <FalhaComNovaTentativa aoTentar={tentarDeNovo}>
          Não foi possível carregar: {faltam.join(', ')}.
          {faltam.includes('chaves Pix') && ' Sem as chaves Pix, a cobrança sai com a chave padrão do clube.'}
        </FalhaComNovaTentativa>
      )}
      <FalhaComNovaTentativa aoTentar={tentarALista}>{mensagemDosErros(erro)}</FalhaComNovaTentativa>
      <ResultadoDaBusca
        busca={filtros.busca}
        quantos={itens.length}
        temMais={temMais}
        pronta={carregada}
        vazio="Nenhuma cobrança encontrada."
        filtros={filtros}
        aoLimpar={() => definirFiltros({})}
        orientacao={
          podeCriar ? 'Crie a primeira nos formulários desta página.' : 'As cobranças do clube aparecem aqui.'
        }
      />
      {itens.length > 0 && (
        <Tabela>
          <TabelaDados aria-label="Cobranças">
            <CabecalhoDaTabela>
              <LinhaDaTabela>
                <ColunaDaTabela>Descrição</ColunaDaTabela>
                <ColunaDaTabela>Devedor</ColunaDaTabela>
                <ColunaDaTabela>Categoria</ColunaDaTabela>
                <ColunaDaTabela className="col-valor">Valor</ColunaDaTabela>
                <ColunaDaTabela>Vencimento</ColunaDaTabela>
                <ColunaDaTabela>Situação</ColunaDaTabela>
              </LinhaDaTabela>
            </CabecalhoDaTabela>
            <CorpoDaTabela>
              {itens.map((item) => (
                <LinhaDaTabela key={item.id}>
                  <CelulaDaTabela rotulo="Descrição" principal>
                    <Link to={`/cobrancas/${item.id}`}>{item.descricao}</Link>
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Devedor">{item.devedor.nome}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Categoria">{item.categoria_nome}</CelulaDaTabela>
                  <CelulaDaTabela rotulo="Valor" className="col-valor">
                    {reais(item.valor)}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Vencimento" className="col-data">
                    {dataCurta(item.vencimento)}
                  </CelulaDaTabela>
                  <CelulaDaTabela rotulo="Situação">
                    <SeloDeSituacao tom={tomDaSituacao(item.situacao)}>
                      {SITUACAO_DA_COBRANCA[item.situacao] ?? item.situacao}
                    </SeloDeSituacao>
                  </CelulaDaTabela>
                </LinhaDaTabela>
              ))}
            </CorpoDaTabela>
          </TabelaDados>
        </Tabela>
      )}
      <MaisDaLista
        temMais={temMais}
        carregando={carregando}
        falha={falha}
        aoCarregar={carregarSeguinte}
      />
      {podeCriar && (
        <section aria-label="Criar cobranças" className="dash-duas-colunas">
          <Cartao>
            <FormularioAvulso
              categorias={categorias}
              chaves={chaves}
              pessoas={pessoas.itens}
              aoCriar={() => definirRecarga((r) => r + 1)}
            />
          </Cartao>
          <Cartao>
            <FormularioLote
              categorias={categorias}
              pessoas={pessoas.itens}
              aoCriar={() => definirRecarga((r) => r + 1)}
            />
          </Cartao>
        </section>
      )}
    </Pagina>
  )
}
