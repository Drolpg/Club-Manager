import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { financeiro, type FiltrosMinhasCobrancas, type MinhaCobrancaItem } from '../api/financeiro'
import { FalhaComNovaTentativa, Pagina, Selecao } from '../componentes'
import { ListaVazia } from '../ListaVazia'
import { dataCurta, diaDoInstante, reais } from '../formatos'
import { SITUACAO_DA_COBRANCA, mensagemDosErros } from '../mensagens'
import { tomDaSituacao } from '../situacoes'
import {
  BarraDeFiltros,
  CabecalhoDaTabela,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  LinhaDaTabela,
  SeloDeSituacao,
  Tabela,
  TabelaDados,
} from '../ui'
import { MaisDaLista } from '../MaisDaLista'
import { useCarregarMais } from '../useCarregarMais'
import { useErroDaLista } from '../useErroDaLista'
import { lerFiltros, useFiltroDaUrl } from '../useFiltroDaUrl'
import { useLugarNaLista } from '../useLugarNaLista'

/** A data que interessa na situação. A estornada também tem as duas, mas ali elas confundiriam. */
function dataDoPagamento(item: MinhaCobrancaItem): string | null {
  const { situacao, pagamento_registrado_em: enviado, data_pagamento: pago } = item
  if (situacao === 'EM_VALIDACAO' && enviado) return `Enviado em ${diaDoInstante(enviado)}`
  if (situacao === 'PAGA' && pago) return `Pago em ${dataCurta(pago)}`
  return null
}

/** Lista as cobranças do usuário autenticado, inclusive diretores sem cargo. */
export function MinhasCobrancas() {
  const [filtros, definirFiltros] = useFiltroDaUrl<FiltrosMinhasCobrancas>((parametros) =>
    lerFiltros(parametros).codigo('situacao', SITUACAO_DA_COBRANCA),
  )
  const [itens, definirItens] = useState<MinhaCobrancaItem[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregada, definirCarregada] = useState(false)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()

  useEffect(() => {
    let vivo = true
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
      // A lista na tela ainda é a anterior: o cursor dela não serve à consulta nova.
      definirTemMais(false)
      definirCarregada(false)
    }
  }, [filtros, tentativa, definirErro])

  const { carregando, falha, carregarMais } = useCarregarMais(JSON.stringify(filtros))

  function carregarSeguinte() {
    const ultimo = itens[itens.length - 1]
    if (!ultimo) return
    carregarMais(
      () => financeiro.minhasCobrancas({ ...filtros, antes: ultimo.id }),
      (pagina) => {
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
      },
    )
  }
  useLugarNaLista({ itens: itens.length, temMais, carregando, carregarSeguinte })

  return (
    <Pagina titulo="Minhas cobranças">
      <BarraDeFiltros rotulo="Filtrar minhas cobranças" ativos={filtros.situacao ? 1 : 0}>
        <Selecao
          rotulo="Situação"
          value={filtros.situacao ?? ''}
          aoMudar={(situacao) => definirFiltros({ situacao })}
        >
          <option value="">Todas</option>
          {Object.entries(SITUACAO_DA_COBRANCA).map(([codigo, rotulo]) => (
            <option key={codigo} value={codigo}>
              {rotulo}
            </option>
          ))}
        </Selecao>
      </BarraDeFiltros>
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erro)}</FalhaComNovaTentativa>
      {carregada && itens.length === 0 && (
        <ListaVazia
          frase="Nenhuma cobrança encontrada."
          filtros={filtros}
          aoLimpar={() => definirFiltros({})}
          orientacao="Você não tem nada a pagar. Uma cobrança nova para você aparece aqui."
        />
      )}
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
                    <div className="situacao-com-data">
                      <SeloDeSituacao tom={tomDaSituacao(item.situacao)}>
                        {SITUACAO_DA_COBRANCA[item.situacao] ?? item.situacao}
                      </SeloDeSituacao>
                      {dataDoPagamento(item) && <small>{dataDoPagamento(item)}</small>}
                    </div>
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
    </Pagina>
  )
}
