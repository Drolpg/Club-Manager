import { useEffect, useRef, useState } from 'react'
import {
  relatorioNaTela,
  type ConsultaDeRelatorio,
  type RelatorioNaTela,
  type TabelaDoRelatorio,
  type ValorDoRelatorio,
} from '../api/relatorios'
import { Alerta } from '../componentes'
import { dataCurta, reais } from '../formatos'
import { MaisDaLista } from '../MaisDaLista'
import {
  Botao,
  CabecalhoDaTabela,
  CartaoMetrica,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  EstadoVazio,
  LinhaDaTabela,
  Tabela,
  TabelaDados,
} from '../ui'
import { useCarregarMais } from '../useCarregarMais'

const inteiro = new Intl.NumberFormat('pt-BR')

/** O valor como a pessoa lê. O tipo que o site ainda não conhece sai como veio. */
function comoTexto(tipo: string, valor: ValorDoRelatorio): string {
  if (valor === null || valor === '') return '—'
  if (tipo === 'DINHEIRO') return reais(String(valor))
  if (tipo === 'DATA') return dataCurta(String(valor))
  if (tipo === 'INTEIRO') return inteiro.format(Number(valor))
  if (tipo === 'SIM_NAO') return valor ? 'Sim' : 'Não'
  return String(valor)
}

const CLASSE_DA_COLUNA: Partial<Record<string, string>> = { DINHEIRO: 'col-valor', DATA: 'col-data' }

function TabelaNaTela({ consulta, inicial }: { consulta: ConsultaDeRelatorio; inicial: TabelaDoRelatorio }) {
  const [linhas, definirLinhas] = useState(inicial.linhas)
  const [mudou, definirMudou] = useState(false)
  const maisLinhas = useCarregarMais('')
  const { posicao, titulo, colunas, total_de_linhas: total, versao } = inicial
  // No celular cada linha vira um cartão, e este é o título dele.
  const principal = colunas.findIndex(({ tipo }) => tipo === 'TEXTO')

  function carregarMais() {
    maisLinhas.carregarMais(
      () => relatorioNaTela(consulta, { tabela: posicao, a_partir_de: linhas.length }),
      ({ tabelas: [parte] }) => {
        // O relatório é montado de novo a cada parte: se ele mudou, a emenda repetiria ou pularia linhas.
        // O total não basta: uma linha que sai e outra que entra o deixam igual.
        if (parte.versao !== versao) definirMudou(true)
        else definirLinhas((atuais) => [...atuais, ...parte.linhas])
      },
    )
  }

  return (
    <section className="pilha" aria-label={titulo}>
      <h3>{titulo}</h3>
      {total === 0 ? (
        <EstadoVazio>Nenhum registro.</EstadoVazio>
      ) : (
        <Tabela>
          <TabelaDados aria-label={titulo}>
            <CabecalhoDaTabela>
              <LinhaDaTabela>
                {colunas.map(({ nome, tipo }) => (
                  <ColunaDaTabela key={nome} className={CLASSE_DA_COLUNA[tipo]}>
                    {nome}
                  </ColunaDaTabela>
                ))}
              </LinhaDaTabela>
            </CabecalhoDaTabela>
            <CorpoDaTabela>
              {linhas.map((linha, numero) => (
                // A linha não traz ID, e a lista só cresce no fim.
                // oxlint-disable-next-line react/no-array-index-key
                <LinhaDaTabela key={numero}>
                  {colunas.map(({ nome, tipo }, coluna) => (
                    <CelulaDaTabela
                      key={nome}
                      rotulo={nome}
                      principal={coluna === principal}
                      className={CLASSE_DA_COLUNA[tipo]}
                    >
                      {comoTexto(tipo, linha[coluna] ?? null)}
                    </CelulaDaTabela>
                  ))}
                </LinhaDaTabela>
              ))}
            </CorpoDaTabela>
          </TabelaDados>
        </Tabela>
      )}
      {total > linhas.length && (
        <p className="ajuda">
          Mostrando {inteiro.format(linhas.length)} de {inteiro.format(total)} linhas.
        </p>
      )}
      {mudou ? (
        <Alerta variante="aviso">
          Este relatório mudou enquanto você lia. Toque em “Ver na tela” para abrir de novo.
        </Alerta>
      ) : (
        <MaisDaLista temMais={total > linhas.length} {...maisLinhas} aoCarregar={carregarMais} />
      )}
    </section>
  )
}

/** Um relatório do clube na tela (RF-205): o resumo, as tabelas em partes e o pedido do arquivo igual. */
export function ResultadoNaTela({
  consulta,
  relatorio,
  formatos,
  enviando,
  aoExportar,
  aoFechar,
}: {
  consulta: ConsultaDeRelatorio
  relatorio: RelatorioNaTela
  formatos: string[]
  enviando: boolean
  aoExportar: (formato: string) => void
  aoFechar: () => void
}) {
  const titulo = useRef<HTMLHeadingElement>(null)
  // O resultado abre abaixo do formulário: sem isto, quem usa o celular ou o teclado não o veria chegar.
  useEffect(() => titulo.current?.focus(), [])
  const vazio = relatorio.tabelas.every((tabela) => tabela.total_de_linhas === 0)

  return (
    <section className="pilha" aria-label={`${relatorio.titulo} na tela`}>
      <h2 ref={titulo} tabIndex={-1}>
        {relatorio.titulo}
      </h2>
      <p className="ajuda">{relatorio.parametros}</p>
      <div className="grupo-botoes">
        {formatos.map((formato) => (
          <Botao key={formato} type="button" disabled={enviando} onClick={() => aoExportar(formato)}>
            Pedir em {formato}
          </Botao>
        ))}
        <Botao type="button" onClick={aoFechar}>
          Fechar
        </Botao>
      </div>
      {relatorio.resumo.length > 0 && (
        <div className="hoje-metricas">
          {relatorio.resumo.map(({ rotulo, valor, tipo }) => (
            <CartaoMetrica key={rotulo} rotulo={rotulo} valor={comoTexto(tipo, valor)} />
          ))}
        </div>
      )}
      {vazio ? (
        <EstadoVazio>Nenhum registro neste relatório.</EstadoVazio>
      ) : (
        relatorio.tabelas.map((tabela) => (
          <TabelaNaTela key={tabela.posicao} consulta={consulta} inicial={tabela} />
        ))
      )}
    </section>
  )
}
