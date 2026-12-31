import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { type DetalheDoUsuario } from '../api/permissoes'
import {
  dashboard,
  type Dashboard as DadosDoDashboard,
  type DashboardBasico,
  type DashboardCompleto,
  type MinhasCobrancasDoPainel,
} from '../api/relatorios'
import { Alerta, Pagina } from '../componentes'
import {
  dataCurta,
  dataPorExtenso,
  diaCurto,
  diaEHora,
  mesPorExtenso,
  porcentagem,
  reais,
  somarCentavos,
} from '../formatos'
import { mensagemDoErro } from '../mensagens'
import { useSessao } from '../sessao'
import {
  Anel,
  BarraProporcional,
  Botao,
  Cartao,
  Destaque,
  EstadoVazio,
  Informacao,
  LinhaDeItem,
  LinkBotao,
  Medida,
} from '../ui'
import { useMinhasDaMoldura } from '../useMinhas'

/** O cargo, os setores e as permissões de quem está logado. A API só devolve os dele. */
function MinhasPermissoes({ detalhe }: { detalhe: DetalheDoUsuario }) {
  return (
    <Cartao aria-label="Meu acesso" titulo="Meu acesso">
      <p>Cargo: {detalhe.cargo?.nome}</p>
      <p>Setores: {detalhe.setores.length ? detalhe.setores.map((s) => s.nome).join(', ') : 'nenhum'}</p>
      <h3>Minhas permissões</h3>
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

/** O sinal da conta: o desenho para quem vê e a palavra para quem ouve. */
function Sinal({ de, lido }: { de: string; lido: string }) {
  return (
    <>
      <span aria-hidden="true" className="conta-sinal">
        {de}
      </span>
      <span className="so-leitor">{lido} </span>
    </>
  )
}

/** O que foi registrado e ainda não entrou no saldo, com o caminho para conferir. */
function EsperandoValidacao({ pendencias }: { pendencias: DashboardCompleto['hoje']['pendencias_de_validacao'] }) {
  const { pagamentos, entradas } = pendencias
  if (!pagamentos.quantidade && !entradas.quantidade) return null
  return (
    <dl className="conta-do-saldo conta-do-saldo--espera">
      <div>
        <dt>
          Esperando validação
          <Informacao sobre="esperandoValidacao" />
        </dt>
        <dd>{reais(somarCentavos([pagamentos.total, entradas.total]))}</dd>
        <dd className="conta-links">
          {pagamentos.quantidade > 0 && (
            <Link to="/cobrancas?situacao=EM_VALIDACAO">
              {contagem(pagamentos.quantidade, 'pagamento', 'pagamentos')} a conferir
            </Link>
          )}
          {entradas.quantidade > 0 && (
            <Link to="/entradas?situacao=EM_VALIDACAO">
              {contagem(entradas.quantidade, 'entrada', 'entradas')} a conferir
            </Link>
          )}
        </dd>
      </div>
    </dl>
  )
}

function DestaqueDoSaldo({ painel }: { painel: DashboardCompleto }) {
  const { hoje, mes, meses, do_mes: doMes } = painel
  const { proporcao } = hoje
  // Sem o acumulado de hoje na API, vale o do mês corrente; em outro mês não há nenhum.
  const acumulado = hoje.saldo_acumulado ?? (mes === meses.ate ? doMes.saldo_acumulado : undefined)
  const temConta = acumulado !== undefined
  const partes = proporcao && {
    livre: porcentagem(proporcao.saldo_livre),
    comprometido: porcentagem(proporcao.comprometido),
  }
  return (
    <div role="group" aria-label="Saldo de hoje">
      <Destaque
        antes={
          <dl className="conta-do-saldo">
            {temConta && (
              <div>
                <dt>
                  Saldo acumulado
                  <Informacao sobre="saldoAcumulado" />
                </dt>
                <dd>{reais(acumulado)}</dd>
              </div>
            )}
            <div>
              <dt>
                {temConta && <Sinal de="−" lido="menos" />}
                Comprometido
                <Informacao sobre="comprometido" />
              </dt>
              <dd>{reais(hoje.comprometido)}</dd>
            </div>
          </dl>
        }
        rotulo={
          <>
            {temConta && <Sinal de="=" lido="igual a" />}
            Saldo livre hoje
          </>
        }
        explicacao="saldoLivre"
        valor={reais(hoje.saldo_livre)}
        tom={Number(hoje.saldo_livre) < 0 ? 'erro' : 'padrao'}
      >
        {proporcao && partes && (
          <BarraProporcional
            ariaLabel={`${partes.livre} livre e ${partes.comprometido} comprometido`}
            segmentos={[
              { tom: 'marca', percentual: proporcao.saldo_livre / 10 },
              { tom: 'aviso', percentual: proporcao.comprometido / 10 },
            ]}
          />
        )}
        <EsperandoValidacao pendencias={hoje.pendencias_de_validacao} />
      </Destaque>
    </div>
  )
}

function PrecisaDeAtencao({ hoje }: { hoje: DashboardCompleto['hoje'] }) {
  const { pagamentos, entradas } = hoje.pendencias_de_validacao
  const { minha_fila: minhaFila, por_tipo: porTipo } = hoje.pendencias_de_aprovacao
  const prestacoes = hoje.prestacoes_pendentes
  const { inadimplencia } = hoje
  // O nome do link diz o que ele abre: "Ver" repetido em cinco linhas não serve a quem ouve a tela.
  const ver = (to: string, oQue: string, decidir = false) => (
    <LinkBotao
      to={to}
      tamanho="pequeno"
      variante={decidir ? 'primario' : 'secundario'}
      aria-label={`${decidir ? 'Decidir' : 'Ver'}: ${oQue}`}
    >
      {decidir ? 'Decidir' : 'Ver'}
    </LinkBotao>
  )
  return (
    <Cartao tag="div" titulo="Precisa de atenção">
      <ul className="lista-de-linhas">
        <LinhaDeItem
          icone="check"
          titulo="Na sua fila"
          detalhe={
            porTipo.length > 0
              ? porTipo.map((t) => (
                  <span key={t.tipo} className="ds-linha-parte">
                    {t.nome}: {t.quantidade} em análise no clube
                  </span>
                ))
              : 'Nada em análise no clube'
          }
          valor={minhaFila}
          acao={ver('/fila', `${minhaFila} na sua fila`, minhaFila > 0)}
        />
        <LinhaDeItem
          icone="carteira"
          titulo="Pagamentos a validar"
          detalhe={contagem(pagamentos.quantidade, 'pagamento', 'pagamentos')}
          valor={reais(pagamentos.total)}
          acao={ver(
            '/cobrancas?situacao=EM_VALIDACAO',
            `${contagem(pagamentos.quantidade, 'pagamento', 'pagamentos')} a validar`,
          )}
        />
        <LinhaDeItem
          icone="baixo"
          titulo="Entradas a validar"
          detalhe={contagem(entradas.quantidade, 'entrada', 'entradas')}
          valor={reais(entradas.total)}
          acao={ver(
            '/entradas?situacao=EM_VALIDACAO',
            `${contagem(entradas.quantidade, 'entrada', 'entradas')} a validar`,
          )}
        />
        <LinhaDeItem
          icone="recibo"
          titulo="Prestação de contas"
          detalhe={`${prestacoes.em_atraso} em atraso, ${prestacoes.em_conferencia} em conferência`}
          valor={prestacoes.aguardando}
          acao={ver('/saidas?fila=prestacao', `${prestacoes.aguardando} aguardando prestação`)}
        />
        <LinhaDeItem
          icone="alerta"
          tom={inadimplencia.cobrancas > 0 ? 'erro' : 'padrao'}
          titulo={
            <>
              Inadimplência
              <Informacao sobre="inadimplencia" />
            </>
          }
          detalhe={`${contagem(inadimplencia.cobrancas, 'cobrança', 'cobranças')}, ${contagem(
            inadimplencia.devedores,
            'devedor',
            'devedores',
          )}`}
          valor={reais(inadimplencia.total)}
          acao={ver(
            '/cobrancas?inadimplentes=1',
            contagem(inadimplencia.cobrancas, 'cobrança inadimplente', 'cobranças inadimplentes'),
          )}
        />
      </ul>
    </Cartao>
  )
}

function NumerosDoMes({ painel }: { painel: DashboardCompleto }) {
  const { do_mes: doMes } = painel
  const { proporcao } = doMes
  const partes = proporcao && {
    entradas: porcentagem(proporcao.entradas),
    saidas: porcentagem(proporcao.saidas),
  }
  const limites = limitesDoMes(painel.mes)
  return (
    <Cartao aria-label="Números do mês" className="numeros-do-mes">
      <div className="mes-com-anel">
        {proporcao && partes && (
          <Anel
            milesimos={proporcao.entradas}
            rotulo="entradas"
            ariaLabel={`Entradas ${partes.entradas} e saídas ${partes.saidas} do movimento do mês`}
          />
        )}
        <dl className="mes-valores">
          <Medida
            grande
            rotulo="Entradas"
            explicacao="entradasDoMes"
            valor={reais(doMes.entradas)}
            tom="ok"
          />
          <Medida
            grande
            rotulo="Saídas"
            explicacao="saidasDoMes"
            valor={reais(doMes.saidas)}
            tom="erro"
          />
        </dl>
      </div>
      <dl className="mes-resumo">
        <div>
          <dt>Resultado</dt>
          <dd className={Number(doMes.resultado) < 0 ? 'negativo' : undefined}>{reais(doMes.resultado)}</dd>
        </div>
        <div>
          <dt>A receber, {contagem(doMes.a_receber.quantidade, 'cobrança', 'cobranças')}</dt>
          <dd>{reais(doMes.a_receber.total)}</dd>
        </div>
        <div>
          {/* O do destaque é sempre o de hoje: num mês que passou, os dois diferem. */}
          <dt>Saldo acumulado, {painel.mes === painel.meses.ate ? 'até hoje' : 'no fim do mês'}</dt>
          <dd>{reais(doMes.saldo_acumulado)}</dd>
        </div>
      </dl>
      <Link to={`/lancamentos?de=${limites.de}&ate=${limites.ate}`}>Ver os lançamentos do mês</Link>
    </Cartao>
  )
}

function EventosEComunicados({ painel }: { painel: DashboardCompleto }) {
  return (
    <Cartao tag="div">
      <section aria-label="Próximos eventos">
        <header className="ds-cartao-cabecalho">
          <h2 className="ds-cartao-titulo">Próximos eventos</h2>
          <Link to="/eventos">Ver calendário</Link>
        </header>
        {painel.proximos_eventos.length ? (
          <ul className="lista-de-linhas">
            {painel.proximos_eventos.map((e) => (
              <LinhaDeItem
                key={e.id}
                icone="calendario"
                titulo={<Link to={`/eventos/${e.id}`}>{e.titulo}</Link>}
                detalhe={`${diaEHora(e.inicio)}\u00a0· ${e.categoria_nome}`}
              />
            ))}
          </ul>
        ) : (
          <p className="ajuda">Nenhum evento publicado pela frente.</p>
        )}
      </section>
      <section aria-label="Últimos comunicados">
        <h2 className="ds-cartao-titulo">Comunicados</h2>
        {painel.ultimos_comunicados.length ? (
          <ul className="lista-de-linhas">
            {painel.ultimos_comunicados.map((c) => (
              <LinhaDeItem
                key={c.id}
                icone="megafone"
                titulo={<Link to={`/feed/${c.id}`}>{c.titulo}</Link>}
                detalhe={
                  <>
                    <span>{diaEHora(c.publicado_em)}</span>
                    {c.fixado && (
                      <>
                        {'\u00a0· '}
                        <span>fixado</span>
                      </>
                    )}
                  </>
                }
              />
            ))}
          </ul>
        ) : (
          <p className="ajuda">Nenhum comunicado publicado.</p>
        )}
      </section>
    </Cartao>
  )
}

function PainelCompleto({ painel }: { painel: DashboardCompleto }) {
  return (
    <>
      <div className="inicio-grade">
        <section aria-label="Hoje" className="inicio-coluna">
          <DestaqueDoSaldo painel={painel} />
          <PrecisaDeAtencao hoje={painel.hoje} />
        </section>
        <div className="inicio-coluna">
          <NumerosDoMes painel={painel} />
          <EventosEComunicados painel={painel} />
        </div>
      </div>
      <MinhasCobrancas minhas={painel.minhas_cobrancas} />
    </>
  )
}

/** O valor do destaque de quem só vê as próprias cobranças: a próxima, o que deve ou nada. */
function DestaqueDasMinhas({ minhas }: { minhas: MinhasCobrancasDoPainel }) {
  const { proxima, atrasadas, em_aberto: emAberto } = minhas
  if (proxima) {
    return (
      <Destaque
        rotulo={`Sua próxima cobrança\u00a0· vence ${diaCurto(proxima.vencimento)}`}
        valor={reais(proxima.valor)}
      >
        <p>{proxima.descricao}</p>
        <LinkBotao to={`/cobrancas/${proxima.id}`} variante="primario">
          Abrir cobrança
        </LinkBotao>
      </Destaque>
    )
  }
  if (atrasadas.quantidade > 0) {
    return <Destaque rotulo="Cobranças atrasadas" valor={reais(atrasadas.total)} tom="erro" />
  }
  if (emAberto.quantidade > 0) return <Destaque rotulo="Cobranças em aberto" valor={reais(emAberto.total)} />
  return <Destaque rotulo="Suas cobranças" valor="Você está em dia" />
}

function PainelBasico({ painel }: { painel: DashboardBasico }) {
  const { em_aberto: emAberto, atrasadas, em_validacao: emValidacao } = painel.minhas_cobrancas
  const naoLidas = painel.notificacoes_nao_lidas
  const situacoes = [
    `${emAberto.quantidade} em aberto (${reais(emAberto.total)})`,
    `${contagem(atrasadas.quantidade, 'atrasada', 'atrasadas')} (${reais(atrasadas.total)})`,
    ...(emValidacao.quantidade > 0 ? [`${emValidacao.quantidade} em validação`] : []),
  ]
  return (
    <>
      <DestaqueDasMinhas minhas={painel.minhas_cobrancas} />
      <Cartao tag="div">
        <div>
          <LinhaDeItem
            tag="section"
            aria-label="Minhas cobranças"
            icone="carteira"
            titulo="Minhas cobranças"
            detalhe={situacoes.join(', ')}
            acao={
              <LinkBotao to="/minhas-cobrancas" tamanho="pequeno" aria-label="Ver minhas cobranças">
                Ver
              </LinkBotao>
            }
          />
          <LinhaDeItem
            tag="div"
            icone="sino"
            titulo="Notificações"
            detalhe={
              naoLidas > 0
                ? `${contagem(naoLidas, 'notificação não lida', 'notificações não lidas')}, no sino do alto`
                : 'Nenhuma notificação não lida'
            }
          />
        </div>
      </Cartao>
    </>
  )
}

/** O lugar dos cartões enquanto o painel não chega. Quem ouve a tela recebe a frase, e não os blocos. */
function Esqueleto({ completo }: { completo: boolean }) {
  return (
    <>
      <span className="so-leitor">Carregando o painel…</span>
      <div aria-hidden="true" className={completo ? 'esqueleto esqueleto--completo' : 'esqueleto'}>
        {Array.from({ length: completo ? 4 : 2 }, (_, indice) => (
          <div key={indice} className="esqueleto-bloco" />
        ))}
      </div>
    </>
  )
}

function usePainel() {
  // Um objeto novo a cada pedido: escolher de novo o mês que falhou também pede de novo.
  const [pedido, definirPedido] = useState<{ mes?: string }>({})
  const [painel, definirPainel] = useState<DadosDoDashboard | null>(null)
  const [erro, definirErro] = useState<unknown>(null)
  useEffect(() => {
    let vivo = true
    dashboard(pedido.mes)
      .then((resposta) => {
        if (!vivo) return
        definirPainel(resposta)
        definirErro(null)
      })
      .catch((falha) => vivo && definirErro(falha))
    return () => {
      vivo = false
    }
  }, [pedido])

  function pedirMes(mes: string) {
    definirPedido({ mes })
  }

  function tentarDeNovo() {
    definirErro(null)
    definirPedido({ ...pedido })
  }

  return { painel, erro, pedirMes, tentarDeNovo }
}

/**
 * A página inicial: o dashboard (RF-102, RF-103). Os números chegam prontos da API, que escolhe o completo ou
 * o básico; o site só formata. O aviso de classificação e o bloco "Meu acesso" não dependem do painel, e um
 * erro dele aparece só no bloco dele: o que já estava na tela fica.
 */
export function Dashboard() {
  const { usuario } = useSessao()
  const { detalhe, erro: erroMinhas } = useMinhasDaMoldura()
  const { painel, erro, pedirMes, tentarDeNovo } = usePainel()
  if (!usuario) return null

  const daGestao = usuario.admin || usuario.tem_cargo
  const completo = painel?.tipo === 'COMPLETO' ? painel : null
  const acoes = (completo || daGestao) && (
    <>
      {completo && (
        <select aria-label="Mês" value={completo.mes} onChange={(e) => pedirMes(e.target.value)}>
          {mesesEntre(completo.meses.de, completo.meses.ate).map((m) => (
            <option key={m} value={m}>
              {mesPorExtenso(m)}
            </option>
          ))}
        </select>
      )}
      {daGestao && (
        <LinkBotao to="/gastos/novo" variante="primario">
          Pedir gasto
        </LinkBotao>
      )}
    </>
  )

  return (
    <Pagina
      titulo={`Olá, ${usuario.nome}.`}
      subtitulo={completo ? dataPorExtenso(completo.hoje.data) : undefined}
      acoes={acoes}
    >
      {!daGestao && (
        <Cartao className="aviso-do-cadastro">
          <p>Seu cadastro está concluído e aguarda a classificação pelo administrador do clube.</p>
        </Cartao>
      )}
      <div aria-live="polite" className="estado-do-painel">
        {erro ? (
          <div className="ds-cartao erro-do-painel">
            <p>Não foi possível carregar o painel: {mensagemDoErro(erro)}</p>
            <Botao tamanho="pequeno" onClick={tentarDeNovo}>
              Tentar de novo
            </Botao>
          </div>
        ) : null}
        {!painel && !erro && <Esqueleto completo={daGestao} />}
      </div>
      {completo && <PainelCompleto painel={completo} />}
      {painel?.tipo === 'BASICO' && <PainelBasico painel={painel} />}
      {usuario.tem_cargo && erroMinhas ? <Alerta>{mensagemDoErro(erroMinhas)}</Alerta> : null}
      {usuario.tem_cargo && detalhe && <MinhasPermissoes detalhe={detalhe} />}
    </Pagina>
  )
}
