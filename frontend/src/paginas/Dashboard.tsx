import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { type DetalheDoUsuario } from '../api/permissoes'
import {
  dashboard,
  type Dashboard as DadosDoDashboard,
  type DashboardCompleto,
  type MinhasCobrancasDoPainel,
} from '../api/relatorios'
import { Alerta, Pagina } from '../componentes'
import { dataCurta, dataEHora, reais } from '../formatos'
import { useMarcaOpcional } from '../marca'
import { mensagemDoErro } from '../mensagens'
import { useSessao } from '../sessao'
import {
  BarraProporcional,
  Cartao,
  CartaoMetrica,
  EstadoVazio,
  SeloDeSituacao,
} from '../ui'
import { useMinhasDaMoldura } from '../useMinhas'

/** O cargo, os setores e as permissões de quem está logado (CA-26 do M3). A API só devolve os dele. */
function MinhasPermissoes({ detalhe }: { detalhe: DetalheDoUsuario }) {
  return (
    <Cartao aria-label="Meu acesso">
      <p>Cargo: {detalhe.cargo?.nome}</p>
      <p>Setores: {detalhe.setores.length ? detalhe.setores.map((s) => s.nome).join(', ') : 'nenhum'}</p>
      <h2>Minhas permissões</h2>
      {detalhe.permissoes.length ? (
        <ul className="lista">
          {detalhe.permissoes.map((p) => (
            <li key={p.codigo}>{p.nome}</li>
          ))}
        </ul>
      ) : (
        <EstadoVazio>Nenhuma permissão concedida ainda.</EstadoVazio>
      )}
    </Cartao>
  )
}

/** "2026-11" em "11/2026". */
function rotuloDoMes(mes: string): string {
  const [ano, numero] = mes.split('-')
  return `${numero}/${ano}`
}

/** Os meses de `de` até `ate` (AAAA-MM), do mais novo para o mais antigo. Só conta inteiros, sem datas. */
function mesesEntre(de: string, ate: string): string[] {
  const [anoDe, mesDe] = de.split('-').map(Number)
  let [ano, mes] = ate.split('-').map(Number)
  const meses: string[] = []
  while (ano > anoDe || (ano === anoDe && mes >= mesDe)) {
    meses.push(`${ano}-${String(mes).padStart(2, '0')}`)
    mes -= 1
    if (mes === 0) {
      mes = 12
      ano -= 1
    }
  }
  return meses
}

/** O primeiro e o último dia do mês (AAAA-MM), para filtrar a lista de lançamentos. */
function limitesDoMes(mes: string): { de: string; ate: string } {
  const [ano, numero] = mes.split('-').map(Number)
  const ultimo = new Date(Date.UTC(ano, numero, 0)).getUTCDate()
  return { de: `${mes}-01`, ate: `${mes}-${String(ultimo).padStart(2, '0')}` }
}

function contagem(quantidade: number, singular: string, plural: string): string {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`
}

function MinhasCobrancas({ minhas }: { minhas: MinhasCobrancasDoPainel }) {
  return (
    <Cartao aria-label="Minhas cobranças" titulo="Minhas cobranças">
      <p>
        {minhas.em_aberto.quantidade} em aberto ({reais(minhas.em_aberto.total)}),{' '}
        {minhas.atrasadas.quantidade} atrasada{minhas.atrasadas.quantidade === 1 ? '' : 's'} (
        {reais(minhas.atrasadas.total)}) e {minhas.em_validacao.quantidade} em validação.
      </p>
      {minhas.proxima && (
        <p>
          Próxima: {minhas.proxima.descricao}, {reais(minhas.proxima.valor)}, vence em{' '}
          {dataCurta(minhas.proxima.vencimento)}.
        </p>
      )}
      <Link to="/minhas-cobrancas">Ver minhas cobranças</Link>
    </Cartao>
  )
}

function PainelCompleto({ painel }: { painel: DashboardCompleto }) {
  const { do_mes: doMes, hoje } = painel
  const limites = limitesDoMes(painel.mes)
  const validacao = hoje.pendencias_de_validacao
  const aprovacao = hoje.pendencias_de_aprovacao
  const prestacoes = hoje.prestacoes_pendentes

  const entradasNum = Number(doMes.entradas)
  const saidasNum = Number(doMes.saidas)
  const resultadoNum = Number(doMes.resultado)
  const saldoAcumNum = Number(doMes.saldo_acumulado)
  const mov = entradasNum + saidasNum
  const pctEntradas = mov > 0 ? Math.round((entradasNum / mov) * 100) : 0
  const pctSaidas = 100 - pctEntradas

  const saldoLivreNum = Number(hoje.saldo_livre)
  const comprometidoNum = Number(hoje.comprometido)
  const totalComposicao = saldoLivreNum + comprometidoNum
  const exibeComposicao = saldoAcumNum > 0 && saldoLivreNum >= 0 && totalComposicao > 0
  const pctLivre = exibeComposicao ? Math.round((saldoLivreNum / totalComposicao) * 100) : 0
  const pctComprometido = 100 - pctLivre

  return (
    <>
      <Cartao
        aria-label="Números do mês"
        titulo={rotuloDoMes(painel.mes)}
        acoes={<Link to={`/lancamentos?de=${limites.de}&ate=${limites.ate}`}>Ver os lançamentos do mês</Link>}
      >
        <div className="kpi-grade-principal">
          <CartaoMetrica rotulo="Entradas" valor={reais(doMes.entradas)} destaque="ok" />
          <CartaoMetrica rotulo="Saídas" valor={reais(doMes.saidas)} destaque="erro" />
          <CartaoMetrica
            rotulo="Resultado"
            valor={reais(doMes.resultado)}
            destaque={resultadoNum < 0 ? 'erro' : 'padrao'}
          />
          <CartaoMetrica rotulo="Saldo acumulado" valor={reais(doMes.saldo_acumulado)} destaque="marca" />
          <CartaoMetrica
            rotulo="A receber no mês"
            valor={reais(doMes.a_receber.total)}
            detalhe={contagem(doMes.a_receber.quantidade, 'cobrança', 'cobranças')}
          />
        </div>
        {mov > 0 && (
          <BarraProporcional
            rotulo={`Proporção do mês: Entradas ${pctEntradas}% e Saídas ${pctSaidas}%`}
            ariaLabel={`Entradas representam ${pctEntradas}% e saídas ${pctSaidas}% no mês`}
            segmentos={[
              { tom: 'ok', percentual: pctEntradas },
              { tom: 'erro', percentual: pctSaidas },
            ]}
          />
        )}
      </Cartao>

      <div className="dash-duas-colunas">
        <div className="dash-coluna">
          <Cartao aria-label={`Hoje, ${dataCurta(hoje.data)}`} titulo={`Hoje, ${dataCurta(hoje.data)}`}>
            <div className="hoje-metricas">
              <CartaoMetrica
                rotulo="Saldo livre"
                valor={reais(hoje.saldo_livre)}
                destaque={saldoLivreNum < 0 ? 'erro' : 'marca'}
              />
              <CartaoMetrica
                rotulo="Comprometido"
                valor={reais(hoje.comprometido)}
                destaque={comprometidoNum > 0 ? 'aviso' : 'padrao'}
              />
            </div>
            {exibeComposicao && (
              <BarraProporcional
                rotulo={`Composição do saldo: ${pctLivre}% livre e ${pctComprometido}% comprometido`}
                ariaLabel={`${pctLivre}% saldo livre e ${pctComprometido}% comprometido`}
                segmentos={[
                  { tom: 'marca', percentual: pctLivre },
                  { tom: 'aviso', percentual: pctComprometido },
                ]}
              />
            )}
            <dl className="lista-pendencias">
              <div className="pendencia-linha">
                <dt>Pendências de validação</dt>
                <dd>
                  {contagem(validacao.pagamentos.quantidade, 'pagamento', 'pagamentos')} (
                  {reais(validacao.pagamentos.total)}) e{' '}
                  {contagem(validacao.entradas.quantidade, 'entrada', 'entradas')} (
                  {reais(validacao.entradas.total)})
                </dd>
              </div>
              <div className="pendencia-linha">
                <dt>Pendências de aprovação</dt>
                <dd>
                  <Link to="/fila">{aprovacao.minha_fila} na sua fila</Link>
                  {aprovacao.por_tipo.length > 0 && (
                    <ul className="pendencia-sublista">
                      {aprovacao.por_tipo.map((t) => (
                        <li key={t.tipo}>
                          {t.nome}: {t.quantidade} em análise no clube
                        </li>
                      ))}
                    </ul>
                  )}
                </dd>
              </div>
              <div className="pendencia-linha">
                <dt>Prestações de contas</dt>
                <dd>
                  <Link to="/saidas?fila=prestacao">{prestacoes.aguardando} aguardando prestação</Link>,{' '}
                  {prestacoes.em_atraso} em atraso e {prestacoes.em_conferencia} em conferência
                </dd>
              </div>
              <div className="pendencia-linha">
                <dt>Inadimplência</dt>
                <dd>
                  <Link to="/cobrancas?inadimplentes=1">
                    {contagem(
                      hoje.inadimplencia.cobrancas,
                      'cobrança inadimplente',
                      'cobranças inadimplentes',
                    )}
                  </Link>{' '}
                  de {contagem(hoje.inadimplencia.devedores, 'devedor', 'devedores')},{' '}
                  {reais(hoje.inadimplencia.total)}
                </dd>
              </div>
            </dl>
          </Cartao>
        </div>

        <div className="dash-coluna">
          <Cartao
            aria-label="Próximos eventos"
            titulo="Próximos eventos"
            acoes={<Link to="/eventos">Ver calendário</Link>}
          >
            {painel.proximos_eventos.length ? (
              <ul className="lista-limpa">
                {painel.proximos_eventos.map((e) => (
                  <li key={e.id} className="lista-item-linha">
                    <Link to={`/eventos/${e.id}`}>{e.titulo}</Link>
                    <span className="lista-item-meta">
                      {dataEHora.format(new Date(e.inicio))}, {e.categoria_nome}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EstadoVazio>Nenhum evento publicado pela frente.</EstadoVazio>
            )}
          </Cartao>

          <Cartao aria-label="Últimos comunicados" titulo="Últimos comunicados">
            {painel.ultimos_comunicados.length ? (
              <ul className="lista-limpa">
                {painel.ultimos_comunicados.map((c) => (
                  <li key={c.id} className="lista-item-linha">
                    <div>
                      <Link to={`/feed/${c.id}`}>{c.titulo}</Link>{' '}
                      <span className="lista-item-meta">
                        {dataEHora.format(new Date(c.publicado_em))}
                      </span>
                    </div>
                    {c.fixado && <SeloDeSituacao tom="marca">fixado</SeloDeSituacao>}
                  </li>
                ))}
              </ul>
            ) : (
              <EstadoVazio>Nenhum comunicado publicado.</EstadoVazio>
            )}
          </Cartao>

          <MinhasCobrancas minhas={painel.minhas_cobrancas} />
        </div>
      </div>
    </>
  )
}

function usePainel(mes: string | undefined) {
  const [painel, definirPainel] = useState<DadosDoDashboard | null>(null)
  const [erro, definirErro] = useState<unknown>(null)
  useEffect(() => {
    let vivo = true
    dashboard(mes)
      .then((resposta) => {
        if (!vivo) return
        definirPainel(resposta)
        definirErro(null)
      })
      .catch((falha) => vivo && definirErro(falha))
    return () => {
      vivo = false
    }
  }, [mes])
  return { painel, erro }
}

/**
 * A página inicial: o dashboard (RF-102, RF-103). Os números chegam prontos da API, que escolhe o completo
 * ou o básico; o site só formata. O aviso de classificação e o bloco "Meu acesso" continuam como estavam
 * (D10), e um erro do painel aparece só no bloco dele.
 */
export function Dashboard() {
  const { usuario } = useSessao()
  const contextoMarca = useMarcaOpcional()
  const { detalhe, erro: erroMinhas } = useMinhasDaMoldura()
  const [mes, definirMes] = useState<string | undefined>(undefined)
  const { painel, erro } = usePainel(mes)
  if (!usuario) return null
  const titulo = contextoMarca?.marca.nome_do_clube || 'Club Manager'

  const seletorMes =
    painel?.tipo === 'COMPLETO' ? (
      <label className="opcao">
        Mês{' '}
        <select aria-label="Mês" value={painel.mes} onChange={(e) => definirMes(e.target.value)}>
          {mesesEntre(painel.meses.de, painel.meses.ate).map((m) => (
            <option key={m} value={m}>
              {rotuloDoMes(m)}
            </option>
          ))}
        </select>
      </label>
    ) : undefined

  return (
    <Pagina titulo={titulo} acoes={seletorMes}>
      {!usuario.tem_cargo && !usuario.admin && (
        <Cartao>
          <p>Seu cadastro está concluído e aguarda a classificação pelo administrador do clube.</p>
        </Cartao>
      )}
      {erro ? (
        <p className="erro-do-painel">Não foi possível carregar o painel: {mensagemDoErro(erro)}</p>
      ) : null}
      {painel?.tipo === 'COMPLETO' && <PainelCompleto painel={painel} />}
      {painel?.tipo === 'BASICO' && (
        <>
          <MinhasCobrancas minhas={painel.minhas_cobrancas} />
          <Cartao>
            <p>
              Você tem{' '}
              {contagem(
                painel.notificacoes_nao_lidas,
                'notificação não lida',
                'notificações não lidas',
              )}
              , no sino do cabeçalho.
            </p>
          </Cartao>
        </>
      )}
      {usuario.tem_cargo && erroMinhas ? <Alerta>{mensagemDoErro(erroMinhas)}</Alerta> : null}
      {usuario.tem_cargo && detalhe && <MinhasPermissoes detalhe={detalhe} />}
    </Pagina>
  )
}
