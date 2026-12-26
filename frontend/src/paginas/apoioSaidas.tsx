import { useState } from 'react'
import { urlCotacao, type ConteudoGasto, type EstornoResumo, type VisaoDoCaixa } from '../api/financeiro'
import { Campo } from '../componentes'
import { dataEHora, reais, somarCentavos, valorParaApi } from '../formatos'
import { errosPorItem } from '../mensagens'
import {
  Botao,
  CabecalhoDaTabela,
  Cartao,
  CartaoMetrica,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  LinhaDaTabela,
  ListaDeDetalhes,
  Tabela,
  TabelaDados,
} from '../ui'

export interface ItemEditavel {
  chave: number
  descricao: string
  valor: string
}

/** Cartões consolidados do caixa: entradas validadas, saídas liquidadas e comprometido. */
export function CartoesDoCaixa({ caixa, emDestaque = false }: { caixa: VisaoDoCaixa; emDestaque?: boolean }) {
  return (
    <Cartao
      aria-label="Visão do caixa"
      titulo="Visão do caixa"
      className={emDestaque ? 'ds-destaque' : undefined}
    >
      <div className="hoje-metricas">
        <CartaoMetrica
          rotulo="Entradas validadas"
          valor={reais(caixa.total_entradas_validadas)}
          destaque="ok"
        />
        <CartaoMetrica
          rotulo="Saídas liquidadas"
          valor={reais(caixa.total_saidas_liquidadas)}
          destaque="erro"
        />
        <CartaoMetrica
          rotulo="Comprometido"
          explicacao="comprometido"
          valor={reais(caixa.total_comprometido)}
          destaque="aviso"
        />
      </div>
    </Cartao>
  )
}

/** Bloco padronizado de resumo de estorno ligado a saída, entrada ou cobrança. */
export function BlocoEstorno({ estorno }: { estorno: EstornoResumo }) {
  return (
    <Cartao aria-label="Estorno" titulo="Estorno">
      <ListaDeDetalhes
        itens={[
          { rotulo: 'Valor estornado', valor: reais(estorno.valor) },
          { rotulo: 'Motivo', valor: estorno.motivo_texto },
          { rotulo: 'Justificativa', valor: estorno.justificativa },
          {
            rotulo: 'Registrado por',
            valor: `${estorno.registrado_por.nome} em ${dataEHora.format(new Date(estorno.registrado_em))}`,
          },
        ]}
      />
    </Cartao>
  )
}

/** Exibição estruturada do conteúdo de uma versão de `financeiro.gasto` (sempre como texto). */
export function DetalhesConteudoGasto({ conteudo }: { conteudo: ConteudoGasto }) {
  const total = somarCentavos(conteudo.itens.map((i) => i.valor))
  return (
    <div className="pilha">
      <ListaDeDetalhes
        itens={[
          { rotulo: 'Descrição', valor: conteudo.descricao },
          { rotulo: 'Categoria', valor: conteudo.categoria_nome || conteudo.categoria_id },
          { rotulo: 'Setor', valor: conteudo.setor_nome || conteudo.setor_id },
          {
            rotulo: 'Cotação',
            valor: conteudo.cotacao_id ? (
              <a href={urlCotacao(conteudo.cotacao_id)} target="_blank" rel="noopener noreferrer">
                Abrir cotação{conteudo.cotacao_nome ? ` (${conteudo.cotacao_nome})` : ''}
              </a>
            ) : null,
            oculto: !conteudo.cotacao_id,
          },
        ]}
      />
      <Tabela>
        <TabelaDados aria-label="Itens do gasto">
          <CabecalhoDaTabela>
            <LinhaDaTabela>
              <ColunaDaTabela>Item</ColunaDaTabela>
              <ColunaDaTabela className="col-valor">Valor</ColunaDaTabela>
            </LinhaDaTabela>
          </CabecalhoDaTabela>
          <CorpoDaTabela>
            {conteudo.itens.map((item, idx) => (
              // Lista imutável vinda da versão persistida.
              // oxlint-disable-next-line react/no-array-index-key
              <LinhaDaTabela key={`${item.descricao}-${idx}`}>
                <CelulaDaTabela rotulo="Item" principal>
                  {item.descricao}
                </CelulaDaTabela>
                <CelulaDaTabela rotulo="Valor" className="col-valor">
                  {reais(item.valor)}
                </CelulaDaTabela>
              </LinhaDaTabela>
            ))}
          </CorpoDaTabela>
          <tfoot>
            <tr>
              <th>Total</th>
              <td className="col-valor">{reais(total)}</td>
            </tr>
          </tfoot>
        </TabelaDados>
      </Tabela>
    </div>
  )
}

/** Lista dinâmica de itens com adição/remoção e cálculo exato em tempo real. */
export function ListaDeItensEditavel({
  itens,
  aoMudar,
  mexeu,
  erros,
  erro = null,
}: {
  itens: ItemEditavel[]
  aoMudar: (novos: ItemEditavel[]) => void
  /** Pôr ou tirar um item é por botão, que o `onChange` do formulário não vê. */
  mexeu: () => void
  erros?: string[]
  /** A recusa do último envio: cada item mostra os motivos dele, pela posição. */
  erro?: unknown
}) {
  const proximo = (itens.reduce((m, i) => Math.max(m, i.chave), 0) || 0) + 1
  // O total lê o valor digitado como ele será enviado.
  const total = somarCentavos(itens.map((i) => valorParaApi(i.valor)))
  // Removido um item, as posições daquele envio não valem mais: melhor sem o erro que no item errado.
  const [erroSemPosicao, definirErroSemPosicao] = useState<unknown>(null)
  const porItem = erro === erroSemPosicao ? [] : errosPorItem(erro, 'itens')

  return (
    <fieldset>
      <legend>Itens do gasto</legend>
      {erros?.map((erro) => (
        <p key={erro} className="erro-de-campo">
          {erro}
        </p>
      ))}
      {itens.map((item, idx) => (
        <div key={item.chave} className="item-editavel">
          <Campo
            rotulo={`Descrição do item ${idx + 1}`}
            value={item.descricao}
            erros={porItem[idx]?.descricao}
            aoMudar={(descricao) =>
              aoMudar(itens.map((it) => (it.chave === item.chave ? { ...it, descricao } : it)))
            }
          />
          <Campo
            rotulo={`Valor do item ${idx + 1} (R$)`}
            inputMode="decimal"
            placeholder="0,00"
            value={item.valor}
            erros={porItem[idx]?.valor}
            aoMudar={(valor) =>
              aoMudar(itens.map((it) => (it.chave === item.chave ? { ...it, valor } : it)))
            }
          />
          {itens.length > 1 && (
            <Botao
              type="button"
              variante="perigo"
              tamanho="pequeno"
              onClick={() => {
                definirErroSemPosicao(erro)
                mexeu()
                aoMudar(itens.filter((it) => it.chave !== item.chave))
              }}
            >
              Remover item {idx + 1}
            </Botao>
          )}
        </div>
      ))}
      <Botao
        type="button"
        tamanho="pequeno"
        onClick={() => {
          mexeu()
          aoMudar([...itens, { chave: proximo, descricao: '', valor: '' }])
        }}
      >
        Adicionar item
      </Botao>
      <p className="total-da-lista">Total calculado: {reais(total)}</p>
    </fieldset>
  )
}
