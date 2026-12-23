import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { acesso, type Usuario } from '../api/acesso'
import {
  PERM_COBRANCAS_CRIAR,
  financeiro,
  type Categoria,
  type ChavePix,
  type CobrancaItem,
  type FiltrosCobrancas,
} from '../api/financeiro'
import { Alerta, Campo, FalhaComNovaTentativa, Pagina, Selecao } from '../componentes'
import { dataCurta, reais, valorParaApi } from '../formatos'
import { SITUACAO_DA_COBRANCA, errosPorCampo, mensagemDoErro } from '../mensagens'
import { useSessao } from '../sessao'
import {
  BarraDeFiltros,
  Botao,
  CabecalhoDaTabela,
  Cartao,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  EstadoVazio,
  LinhaDaTabela,
  SeloDeSituacao,
  Tabela,
  TabelaDados,
} from '../ui'
import { useCarregarMais } from '../useCarregarMais'
import { usePodeFinanceiro } from '../useFinanceiro'
import { useTravaDeEnvio } from '../useTravaDeEnvio'

function tomDaCobranca(situacao: string): 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca' {
  switch (situacao) {
    case 'PAGA':
      return 'ok'
    case 'EM_VALIDACAO':
    case 'EM_ABERTO':
      return 'marca'
    case 'ATRASADA':
    case 'QUESTIONADA':
      return 'aviso'
    case 'CANCELADA':
    case 'ESTORNADA':
      return 'erro'
    default:
      return 'neutro'
  }
}

function FormularioAvulso({
  categorias,
  chaves,
  usuarios,
  ehAdmin,
  aoCriar,
}: {
  categorias: Categoria[]
  chaves: ChavePix[]
  usuarios: Usuario[]
  ehAdmin: boolean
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
  const { enviando, travar } = useTravaDeEnvio()
  const campos = errosPorCampo(erro)

  async function criar() {
    definirErro(null)
    try {
      await financeiro.criarCobranca({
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
    <form aria-label="Nova cobrança avulsa" onSubmit={enviar}>
      <h3>Nova cobrança avulsa</h3>
      {ehAdmin ? (
        <Selecao rotulo="Devedor" value={devedorId} aoMudar={definirDevedorId}>
          <option value="">Escolha o diretor</option>
          {usuarios
            .filter((u) => u.situacao === 'ATIVO')
            .map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome}
              </option>
            ))}
        </Selecao>
      ) : (
        <Campo rotulo="Devedor" value={devedorId} aoMudar={definirDevedorId} erros={campos.devedor_id} />
      )}
      <Selecao rotulo="Categoria" value={categoriaId} aoMudar={definirCategoriaId}>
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
        placeholder="0.00"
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
      <div>
        <Botao type="submit" variante="primario" disabled={enviando}>
          Criar cobrança
        </Botao>
      </div>
    </form>
  )
}

function FormularioLote({
  categorias,
  aoCriar,
}: {
  categorias: Categoria[]
  aoCriar: () => void
}) {
  const [todos, definirTodos] = useState(false)
  const [idsTexto, definirIdsTexto] = useState('')
  const [categoriaId, definirCategoriaId] = useState('')
  const [descricao, definirDescricao] = useState('')
  const [valor, definirValor] = useState('')
  const [vencimento, definirVencimento] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const { enviando, travar } = useTravaDeEnvio()
  const campos = errosPorCampo(erro)

  async function criar() {
    definirErro(null)
    try {
      const devedorIds = todos
        ? []
        : idsTexto
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
      await financeiro.criarCobrancasEmLote({
        devedor_ids: devedorIds,
        todos_ativos_com_cargo: todos,
        categoria_id: categoriaId,
        descricao,
        valor: valorParaApi(valor),
        vencimento,
        limite_de_inadimplencia: 30,
      })
      definirDescricao('')
      definirValor('')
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
    <form aria-label="Cobrança em lote" onSubmit={enviar}>
      <h3>Cobrança em lote</h3>
      <label className="opcao">
        <input type="checkbox" checked={todos} onChange={(e) => definirTodos(e.target.checked)} />
        Todos os diretores ativos com cargo
      </label>
      {!todos && (
        <Campo
          rotulo="IDs dos devedores (separados por vírgula)"
          value={idsTexto}
          aoMudar={definirIdsTexto}
          erros={campos.devedor_ids}
        />
      )}
      <Selecao rotulo="Categoria" value={categoriaId} aoMudar={definirCategoriaId}>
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
      <div>
        <Botao type="submit" variante="primario" disabled={enviando}>
          Criar em lote
        </Botao>
      </div>
    </form>
  )
}

/** Lista geral das cobranças do clube para gestão e criação (avulsa e em lote). */
export function Cobrancas() {
  const { usuario } = useSessao()
  const podeCriar = usePodeFinanceiro(PERM_COBRANCAS_CRIAR)
  // O dashboard abre esta tela já filtrada pelos inadimplentes (`?inadimplentes=1`).
  const [parametros] = useSearchParams()
  const [filtros, definirFiltros] = useState<FiltrosCobrancas>(() =>
    parametros.get('inadimplentes') ? { inadimplentes: true } : {},
  )
  const [categorias, definirCategorias] = useState<Categoria[]>([])
  const [chaves, definirChaves] = useState<ChavePix[]>([])
  const [usuarios, definirUsuarios] = useState<Usuario[]>([])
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
    if (usuario?.admin) {
      acesso.usuarios().then(definirUsuarios).catch(falhou('diretores'))
    }
    return () => {
      vivo = false
    }
  }, [usuario?.admin, tentativa])

  function tentarDeNovo() {
    definirListasQueFalharam([])
    definirTentativa((atual) => atual + 1)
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
    }
  }, [filtros, recarga])

  const { carregando, carregarMais } = useCarregarMais(JSON.stringify([filtros, recarga]))

  function carregarSeguinte() {
    const ultimo = itens[itens.length - 1]
    if (!ultimo) return
    carregarMais(
      () => financeiro.cobrancas({ ...filtros, antes: ultimo.id }),
      (pagina) => {
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
      },
      definirErro,
    )
  }

  // Chaves Pix e diretores só servem aos formulários de criar.
  const faltam = listasQueFalharam.filter((lista) => podeCriar || lista === 'categorias')

  const ativos = [
    filtros.situacao,
    filtros.categoria_id,
    filtros.de,
    filtros.ate,
    filtros.inadimplentes,
  ].filter(Boolean).length

  return (
    <Pagina titulo="Cobranças">
      <BarraDeFiltros rotulo="Filtrar cobranças" ativos={ativos}>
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
        <Selecao
          rotulo="Categoria"
          value={filtros.categoria_id ?? ''}
          aoMudar={(categoria_id) =>
            definirFiltros({ ...filtros, categoria_id: categoria_id || undefined })
          }
        >
          <option value="">Todas</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Selecao>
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
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      {carregada && itens.length === 0 && <EstadoVazio>Nenhuma cobrança encontrada.</EstadoVazio>}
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
                    <SeloDeSituacao tom={tomDaCobranca(item.situacao)}>
                      {SITUACAO_DA_COBRANCA[item.situacao] ?? item.situacao}
                    </SeloDeSituacao>
                  </CelulaDaTabela>
                </LinhaDaTabela>
              ))}
            </CorpoDaTabela>
          </TabelaDados>
        </Tabela>
      )}
      {temMais && (
        <div>
          <Botao type="button" disabled={carregando} onClick={carregarSeguinte}>
            Carregar mais
          </Botao>
        </div>
      )}
      {podeCriar && (
        <section aria-label="Criar cobranças" className="dash-duas-colunas">
          <Cartao>
            <FormularioAvulso
              categorias={categorias}
              chaves={chaves}
              usuarios={usuarios}
              ehAdmin={!!usuario?.admin}
              aoCriar={() => definirRecarga((r) => r + 1)}
            />
          </Cartao>
          <Cartao>
            <FormularioLote categorias={categorias} aoCriar={() => definirRecarga((r) => r + 1)} />
          </Cartao>
        </section>
      )}
    </Pagina>
  )
}
