import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import type { EstiloDoClube, SlotDeIcone, TemaDaMarca } from './api/marca'
import { Alerta } from './componentes'
import { useMarca } from './marca'
import { useHaOQuePerder } from './saidaProtegida'
import { SessaoVencida } from './SessaoVencida'
import { Sino } from './Sino'
import { useSessao } from './sessao'
import {
  Botao,
  Icone,
  IconeEscudoPadrao,
  IconeFechar,
  IconeMenu,
  IconeSetaBaixo,
  type NomeDeIcone,
} from './ui'
import {
  COMUNICACAO_PUBLICAR,
  CONVITES_GERENCIAR,
  EVENTOS_PROPOR,
  MARCA_GERENCIAR,
  ProvedorDeMinhas,
  temPermissao,
  useMinhas,
} from './useMinhas'
import { ProvedorDeFiltros, type FiltrosNaMemoria } from './useFiltroDaUrl'
import { ProvedorDeLugares, type Lugares } from './useLugarNaLista'
import { useTravaDeEnvio } from './useTravaDeEnvio'

const ROTULOS_DE_TEMA: ReadonlyArray<{ codigo: TemaDaMarca; rotulo: string }> = [
  { codigo: 'claro', rotulo: 'Claro' },
  { codigo: 'escuro', rotulo: 'Escuro' },
  { codigo: 'neutro', rotulo: 'Neutro' },
]

const nomeDoTema = (tema: TemaDaMarca) => ROTULOS_DE_TEMA.find((item) => item.codigo === tema)?.rotulo

/** A mesma largura do CSS em que o menu deixa de ser gaveta. */
const TELA_LARGA = '(min-width: 960px)'

function LinkMenu({
  to,
  icone,
  modulo,
  children,
}: {
  to: string
  icone: NomeDeIcone
  modulo?: SlotDeIcone
  children: string
}) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) => (isActive ? 'menu-link ativo' : 'menu-link')}
    >
      <Icone nome={icone} slot={modulo} />
      <span>{children}</span>
    </NavLink>
  )
}

/** Cada pessoa escolhe para si, neste aparelho: um dos três temas ou um estilo do clube. */
function SeletorDeTema({ aoEscolher }: { aoEscolher: () => void }) {
  const { temaAtual, alterarTemaLocal, estilos, estiloAtual, escolherEstilo } = useMarca()

  function escolherTema(tema: TemaDaMarca) {
    aoEscolher()
    alterarTemaLocal(tema)
  }

  function escolher(estilo: EstiloDoClube) {
    aoEscolher()
    escolherEstilo(estilo)
  }

  return (
    <>
      <span className="seletor-tema-rotulo">Tema</span>
      <div className="seletor-tema" role="group" aria-label="Tema visual">
        {ROTULOS_DE_TEMA.map((item) => {
          const escolhido = !estiloAtual && temaAtual === item.codigo
          return (
            <button
              key={item.codigo}
              type="button"
              aria-pressed={escolhido}
              className={escolhido ? 'ativo' : undefined}
              onClick={() => escolherTema(item.codigo)}
            >
              {item.rotulo}
            </button>
          )
        })}
      </div>
      {estilos.length > 0 && (
        <>
          <span className="seletor-tema-rotulo">Estilos do clube</span>
          <div className="seletor-estilos" role="group" aria-label="Estilos do clube">
            {estilos.map((estilo) => (
              <button
                key={estilo.id}
                type="button"
                aria-pressed={estilo.id === estiloAtual?.id}
                onClick={() => escolher(estilo)}
              >
                <span className="amostra-de-cor" style={{ background: estilo.cor }} aria-hidden="true" />
                <span>
                  {estilo.nome}{' '}
                  <small>
                    <span className="so-leitor">Estilo do clube,</span> fundo {estilo.base}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )
}

/**
 * A moldura comum das telas logadas: barra lateral responsiva (gaveta no mobile), cabeçalho com o nome
 * de quem está logado, sino e "Sair" (RF-031, D-21).
 */
export function Moldura() {
  const { usuario, sair, versao } = useSessao()
  const { marca, temaAtual, alterarTemaLocal, estiloDesativado } = useMarca()
  const [fundoAvisado, definirFundoAvisado] = useState<TemaDaMarca | null>(null)
  const { pathname } = useLocation()
  const noInicio = pathname === '/'
  // Só quem tem cargo pode ter permissão por cargo ou setor; a mesma resposta serve às telas dentro da moldura.
  const minhas = useMinhas(!!usuario?.tem_cargo, versao)
  const [gavetaAberta, definirGavetaAberta] = useState(false)
  const [temMaisAbaixo, definirTemMaisAbaixo] = useState(false)
  const [rolado, definirRolado] = useState(false)
  const menusRef = useRef<HTMLDivElement>(null)
  const botaoMenuRef = useRef<HTMLButtonElement>(null)
  const botaoFecharRef = useRef<HTMLButtonElement>(null)
  const conteudoRef = useRef<HTMLDivElement>(null)
  // Em que tela a pessoa já mexeu num campo: ao entrar de novo, só a que está intacta é carregada outra vez.
  const telaMexida = useRef('')
  const [retomada, definirRetomada] = useState(0)
  const [lugares] = useState<Lugares>(() => new Map())
  const [filtrosNaMemoria] = useState<FiltrosNaMemoria>(() => new Map())
  const [naoSaiu, definirNaoSaiu] = useState(false)
  const { enviando: saindo, travar } = useTravaDeEnvio()

  const fecharGaveta = () => definirGavetaAberta(false)

  const haOQuePerder = useHaOQuePerder()
  const voltarDaSessaoVencida = useCallback(
    (porAqui: boolean) => {
      if (telaMexida.current !== pathname && !haOQuePerder()) definirRetomada((atual) => atual + 1)
      if (porAqui) conteudoRef.current?.focus()
    },
    [pathname, haOQuePerder],
  )

  function encerrarSessao() {
    void travar(async () => {
      definirNaoSaiu(false)
      try {
        await sair()
      } catch {
        definirNaoSaiu(true)
      }
    })
  }

  // O aviso e a troca do que está guardado andam juntos: quem não viu o aviso continua com a escolha.
  const avisar = !!usuario && estiloDesativado
  if (avisar && fundoAvisado === null) definirFundoAvisado(temaAtual)
  useEffect(() => {
    if (avisar) alterarTemaLocal(temaAtual)
  }, [avisar, temaAtual, alterarTemaLocal])

  useEffect(() => {
    if (!gavetaAberta) return
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') fecharGaveta()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [gavetaAberta])

  // O foco entra na gaveta aberta e volta ao botão do menu quando ela fecha, já com o conteúdo liberado.
  useEffect(() => {
    if (!gavetaAberta) return
    const botaoMenu = botaoMenuRef.current
    botaoFecharRef.current?.focus()
    // Na tela larga o menu é fixo: a gaveta que ficasse aberta deixaria o conteúdo parado.
    const larga = window.matchMedia?.(TELA_LARGA)
    const aoAlargar = () => definirGavetaAberta(false)
    larga?.addEventListener('change', aoAlargar)
    return () => {
      larga?.removeEventListener('change', aoAlargar)
      botaoMenu?.focus()
    }
  }, [gavetaAberta])

  // O menu é mais alto que a tela: sem rolar, quem chega por um link não vê o item em que está.
  useEffect(() => {
    menusRef.current?.querySelector('.menu-link.ativo')?.scrollIntoView?.({ block: 'nearest' })
  }, [pathname, usuario?.id, minhas.detalhe])

  useEffect(() => {
    const aoRolar = () => definirRolado(window.scrollY > 8)
    aoRolar()
    window.addEventListener('scroll', aoRolar, { passive: true })
    return () => window.removeEventListener('scroll', aoRolar)
  }, [])

  useEffect(() => {
    const el = menusRef.current
    if (!el || typeof ResizeObserver !== 'function') return
    const atualizar = () => {
      definirTemMaisAbaixo(el.scrollHeight - el.scrollTop - el.clientHeight > 8)
    }
    const raf = window.requestAnimationFrame(atualizar)
    const observador = new ResizeObserver(atualizar)
    observador.observe(el)
    el.addEventListener('scroll', atualizar, { passive: true })
    return () => {
      window.cancelAnimationFrame(raf)
      observador.disconnect()
      el.removeEventListener('scroll', atualizar)
    }
  }, [usuario?.id, minhas.carregando, minhas.detalhe])

  if (!usuario) return <Outlet />

  const podeGerenciarMarca = usuario.admin || temPermissao(minhas.detalhe, MARCA_GERENCIAR)

  return (
    <ProvedorDeMinhas value={minhas}>
      <div className="shell-autenticado">
        <a
          href="#conteudo"
          className="pular-para-o-conteudo"
          inert={gavetaAberta}
          onClick={(evento) => {
            // Sem mudar o endereço, que é do roteador.
            evento.preventDefault()
            conteudoRef.current?.focus()
          }}
        >
          Pular para o conteúdo
        </a>
        {gavetaAberta && (
          <div
            className="gaveta-fundo"
            aria-hidden="true"
            onClick={fecharGaveta}
          />
        )}
        <aside
          id="menu-lateral"
          className={gavetaAberta ? 'barra-lateral aberta' : 'barra-lateral'}
        >
          <div className="barra-lateral-topo">
            <Link
              to="/"
              className="marca-identidade"
              onClick={fecharGaveta}
            >
              {marca.escudo_url ? (
                <img src={marca.escudo_url} alt="" className="marca-escudo" />
              ) : (
                <IconeEscudoPadrao className="marca-escudo-svg" />
              )}
              <span className="marca-nome">{marca.nome_do_clube}</span>
            </Link>
            <Botao
              ref={botaoFecharRef}
              type="button"
              variante="fantasma"
              tamanho="pequeno"
              className="botao-fechar-gaveta"
              aria-label="Fechar menu"
              onClick={fecharGaveta}
            >
              <IconeFechar />
            </Botao>
          </div>

          <div
            ref={menusRef}
            className="barra-lateral-menus"
            onClick={(evento) => {
              if ((evento.target as HTMLElement).closest('a')) fecharGaveta()
            }}
          >
            <div className="grupo-nav">
              <nav aria-label="Início">
                <LinkMenu to="/" icone="casa" modulo="inicio">Início</LinkMenu>
                <LinkMenu to="/relatorios" icone="grafico" modulo="relatorios">Relatórios</LinkMenu>
                <LinkMenu to="/perfil" icone="pessoas">Meu perfil</LinkMenu>
                <LinkMenu to="/preferencias" icone="sino">Preferências</LinkMenu>
                <LinkMenu to="/aplicativo" icone="baixo">Aplicativo</LinkMenu>
              </nav>
            </div>

            {!usuario.admin && temPermissao(minhas.detalhe, CONVITES_GERENCIAR) && (
              <div className="grupo-nav">
                <p className="grupo-nav-titulo">Convites</p>
                <nav aria-label="Convites">
                  <LinkMenu to="/admin/convites" icone="pessoas">Convites</LinkMenu>
                </nav>
              </div>
            )}

            {usuario.admin && (
              <div className="grupo-nav">
                <p className="grupo-nav-titulo">Administração</p>
                <nav aria-label="Administração">
                  <LinkMenu to="/admin/convites" icone="pessoas">Convites</LinkMenu>
                  <LinkMenu to="/admin/usuarios" icone="pessoas">Usuários</LinkMenu>
                  <LinkMenu to="/admin/cargos" icone="pessoas">Cargos</LinkMenu>
                  <LinkMenu to="/admin/setores" icone="pessoas">Setores</LinkMenu>
                  <LinkMenu to="/admin/permissoes" icone="escudo">Permissões</LinkMenu>
                  <LinkMenu to="/admin/aplicativo" icone="cima">Versões do aplicativo</LinkMenu>
                </nav>
              </div>
            )}

            {(usuario.admin || usuario.tem_cargo) && (
              <div className="grupo-nav">
                <p className="grupo-nav-titulo">Aprovações</p>
                <nav aria-label="Aprovações">
                  <LinkMenu to="/fila" icone="check" modulo="aprovacoes">Fila de pendências</LinkMenu>
                  <LinkMenu to="/solicitacoes" icone="recibo" modulo="aprovacoes">
                    Solicitações
                  </LinkMenu>
                  {usuario.admin && (
                    <LinkMenu to="/admin/motivos" icone="recibo" modulo="aprovacoes">
                      Motivos de decisão
                    </LinkMenu>
                  )}
                </nav>
              </div>
            )}

            <div className="grupo-nav">
              <p className="grupo-nav-titulo">Financeiro</p>
              <nav aria-label="Financeiro">
                <LinkMenu to="/minhas-cobrancas" icone="recibo" modulo="financeiro">
                  Minhas cobranças
                </LinkMenu>
                {(usuario.admin || usuario.tem_cargo) && (
                  <>
                    <LinkMenu to="/lancamentos" icone="carteira" modulo="financeiro">
                      Lançamentos
                    </LinkMenu>
                    <LinkMenu to="/cobrancas" icone="recibo" modulo="financeiro">Cobranças</LinkMenu>
                    <LinkMenu to="/recorrencias" icone="relogio" modulo="financeiro">
                      Recorrências
                    </LinkMenu>
                    <LinkMenu to="/entradas" icone="baixo" modulo="financeiro">Entradas</LinkMenu>
                  </>
                )}
                {usuario.admin && (
                  <LinkMenu to="/configuracao/financeiro" icone="carteira" modulo="financeiro">
                    Configuração financeira
                  </LinkMenu>
                )}
              </nav>
            </div>

            {(usuario.admin || usuario.tem_cargo) && (
              <div className="grupo-nav">
                <p className="grupo-nav-titulo">Saídas e gastos</p>
                <nav aria-label="Saídas e gastos">
                  <LinkMenu to="/saidas" icone="cima" modulo="financeiro">Saídas e gastos</LinkMenu>
                  <LinkMenu to="/gastos/novo" icone="recibo" modulo="financeiro">
                    Pedir gasto
                  </LinkMenu>
                </nav>
              </div>
            )}

            {(usuario.admin || usuario.tem_cargo) && (
              <div className="grupo-nav">
                <p className="grupo-nav-titulo">Eventos</p>
                <nav aria-label="Eventos">
                  <LinkMenu to="/eventos" icone="calendario" modulo="eventos">Calendário</LinkMenu>
                  <LinkMenu to="/eventos/historico" icone="relogio" modulo="eventos">
                    Histórico
                  </LinkMenu>
                  {(usuario.admin || temPermissao(minhas.detalhe, EVENTOS_PROPOR)) && (
                    <LinkMenu to="/eventos/novo" icone="calendario" modulo="eventos">
                      Propor evento
                    </LinkMenu>
                  )}
                  {usuario.admin && (
                    <LinkMenu to="/admin/categorias-de-evento" icone="calendario" modulo="eventos">
                      Categorias de evento
                    </LinkMenu>
                  )}
                </nav>
              </div>
            )}

            {(usuario.admin || usuario.tem_cargo) && (
              <div className="grupo-nav">
                <p className="grupo-nav-titulo">Comunicação</p>
                <nav aria-label="Comunicação">
                  <LinkMenu to="/feed" icone="megafone" modulo="comunicacao">Feed</LinkMenu>
                  <LinkMenu to="/documentos" icone="recibo" modulo="comunicacao">Documentos</LinkMenu>
                  {(usuario.admin || temPermissao(minhas.detalhe, COMUNICACAO_PUBLICAR)) && (
                    <LinkMenu to="/feed/novo" icone="megafone" modulo="comunicacao">
                      Publicar comunicado
                    </LinkMenu>
                  )}
                  {usuario.admin && (
                    <LinkMenu to="/admin/categorias-de-documento" icone="recibo" modulo="comunicacao">
                      Categorias de documento
                    </LinkMenu>
                  )}
                </nav>
              </div>
            )}

            {podeGerenciarMarca && (
              <div className="grupo-nav">
                <p className="grupo-nav-titulo">Marca</p>
                <nav aria-label="Personalização">
                  <LinkMenu to="/admin/marca" icone="escudo">Personalização</LinkMenu>
                </nav>
              </div>
            )}
          </div>

          {temMaisAbaixo && (
            <div className="barra-lateral-pista-rolagem" aria-hidden="true">
              <span>Mais módulos abaixo</span>
              <IconeSetaBaixo />
            </div>
          )}

          <div className="barra-lateral-rodape">
            <SeletorDeTema aoEscolher={() => definirFundoAvisado(null)} />
          </div>
        </aside>

        <div className="conteudo-principal" inert={gavetaAberta}>
          <header className={rolado ? 'cabecalho rolado' : 'cabecalho'}>
            <Botao
              ref={botaoMenuRef}
              type="button"
              variante="fantasma"
              tamanho="pequeno"
              className="botao-menu"
              aria-label="Abrir menu"
              aria-expanded={gavetaAberta}
              aria-controls="menu-lateral"
              onClick={() => definirGavetaAberta((atual) => !atual)}
            >
              <IconeMenu />
            </Botao>
            {/* No Início, quem saúda é o título da tela. */}
            {!noInicio && <span className="cabecalho-nome">Olá, {usuario.nome}</span>}
            <div className="cabecalho-acoes">
              <Sino />
              <Botao
                type="button"
                tamanho="pequeno"
                className="botao-sair"
                disabled={saindo}
                onClick={encerrarSessao}
              >
                Sair
              </Botao>
            </div>
          </header>
          <Alerta>{naoSaiu ? 'Não foi possível sair. Tente de novo.' : null}</Alerta>
          {/* A região fica na página antes do texto, para o leitor de tela anunciá-lo. */}
          <div aria-live="polite">
            {fundoAvisado && (
              <div className="alerta alerta--info aviso-do-estilo">
                <p>
                  O estilo que você usava foi desativado. Agora vale o tema {nomeDoTema(fundoAvisado)}.
                </p>
                <Botao
                  variante="fantasma"
                  tamanho="pequeno"
                  aria-label="Fechar aviso"
                  onClick={() => {
                    definirFundoAvisado(null)
                    conteudoRef.current?.focus()
                  }}
                >
                  <IconeFechar />
                </Botao>
              </div>
            )}
          </div>
          <ProvedorDeLugares value={lugares}>
            <ProvedorDeFiltros value={filtrosNaMemoria}>
              <div
                ref={conteudoRef}
                id="conteudo"
                tabIndex={-1}
                onChange={() => {
                  telaMexida.current = pathname
                }}
              >
                <Fragment key={retomada}>
                  <Outlet />
                </Fragment>
              </div>
            </ProvedorDeFiltros>
          </ProvedorDeLugares>
        </div>
        <SessaoVencida aoVoltar={voltarDaSessaoVencida} />
      </div>
    </ProvedorDeMinhas>
  )
}
