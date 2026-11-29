import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { financeiro, type CobrancaItem, type FiltrosMinhasCobrancas } from '../api/financeiro'
import { Alerta, Pagina, Selecao } from '../componentes'
import { dataCurta, reais } from '../formatos'
import { SITUACAO_DA_COBRANCA, mensagemDoErro } from '../mensagens'
import {
  BarraDeFiltros,
  Botao,
  CabecalhoDaTabela,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  EstadoVazio,
  LinhaDaTabela,
  SeloDeSituacao,
  Tabela,
  TabelaDados,
} from '../ui'

type TomDeSituacao = 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca'

function tomDaCobranca(situacao: string): TomDeSituacao {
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

/** Lista as cobranças do usuário autenticado, inclusive diretores sem cargo. */
export function MinhasCobrancas() {
  const [situacao, definirSituacao] = useState('')
  const [itens, definirItens] = useState<CobrancaItem[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregada, definirCarregada] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    let vivo = true
    const filtros: FiltrosMinhasCobrancas = situacao ? { situacao } : {}
    financeiro
      .minhasCobrancas(filtros)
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
    }
  }, [situacao])

  async function carregarMais() {
    const ultimo = itens[itens.length - 1]
    if (!ultimo) return
    try {
      const pagina = await financeiro.minhasCobrancas({
        ...(situacao ? { situacao } : {}),
        antes: ultimo.id,
      })
      definirItens((atuais) => [...atuais, ...pagina.itens])
      definirTemMais(pagina.tem_mais)
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <Pagina titulo="Minhas cobranças">
      <BarraDeFiltros rotulo="Filtrar minhas cobranças" ativos={situacao ? 1 : 0}>
        <Selecao rotulo="Situação" value={situacao} aoMudar={definirSituacao}>
          <option value="">Todas</option>
          {Object.entries(SITUACAO_DA_COBRANCA).map(([codigo, rotulo]) => (
            <option key={codigo} value={codigo}>
              {rotulo}
            </option>
          ))}
        </Selecao>
      </BarraDeFiltros>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      {carregada && itens.length === 0 && <EstadoVazio>Nenhuma cobrança encontrada.</EstadoVazio>}
      {itens.length > 0 && (
        <Tabela>
          <TabelaDados aria-label="Minhas cobranças">
            <CabecalhoDaTabela>
              <LinhaDaTabela>
                <ColunaDaTabela>Descrição</ColunaDaTabela>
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
          <Botao type="button" onClick={() => void carregarMais()}>
            Carregar mais
          </Botao>
        </div>
      )}
    </Pagina>
  )
}
