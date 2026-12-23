import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import type { TemaDaMarca } from './api/marca'
import { Alerta } from './componentes'
import { useMarca } from './marca'
import { Sino } from './Sino'
import { useSessao } from './sessao'
import {
  Botao,
  IconeAdministracao,
  IconeEscudoPadrao,
  IconeFechar,
  IconeMenu,
  IconeModulo,
  IconePersonalizacao,
  IconeSetaBaixo,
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
import { useTravaDeEnvio } from './useTravaDeEnvio'

const ROTULOS_DE_TEMA: ReadonlyArray<{ codigo: TemaDaMarca; rotulo: string }> = [
  { codigo: 'claro', rotulo: 'Claro' },
  { codigo: 'escuro', rotulo: 'Escuro' },
  { codigo: 'neutro', rotulo: 'Neutro' },
]

function LinkMenu({ to, children }: { to: string; children: string }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) => (isActive ? 'menu-link ativo' : 'menu-link')}
    >
      {children}
    </NavLink>
  )
}

/**
 * A moldura comum das telas logadas: barra lateral responsiva (gaveta no mobile), cabeçalho com o nome
 * de quem está logado, sino e "Sair" (RF-031, D-21).
 */
export function Moldura() {
  const { usuario, sair, versao } = useSessao()
  const { marca, temaAtual, alterarTemaLocal } = useMarca()
  // Só quem tem cargo pode ter permissão por cargo ou setor; a mesma resposta serve às telas dentro da moldura.
  const minhas = useMinhas(!!usuario?.tem_cargo, versao)
  const [gavetaAberta, definirGavetaAberta] = useState(false)
  const [temMaisAbaixo, definirTemMaisAbaixo] = useState(false)
  const menusRef = useRef<HTMLDivElement>(null)
  const [naoSaiu, definirNaoSaiu] = useState(false)
  const { enviando: saindo, travar } = useTravaDeEnvio()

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

  useEffect(() => {
    if (!gavetaAberta) return
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') definirGavetaAberta(false)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [gavetaAberta])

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
        {gavetaAberta && (
          <div
            className="gaveta-fundo"
            aria-hidden="true"
            onClick={() => definirGavetaAberta(false)}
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
              onClick={() => definirGavetaAberta(false)}
            >
              {marca.escudo_url ? (
                <img src={marca.escudo_url} alt="" className="marca-escudo" />
              ) : (
                <IconeEscudoPadrao className="marca-escudo-svg" />
              )}
              <span className="marca-nome">{marca.nome_do_clube}</span>
            </Link>
            <Botao
              type="button"
              variante="fantasma"
              tamanho="pequeno"
              className="botao-fechar-gaveta"
              aria-label="Fechar menu"
              onClick={() => definirGavetaAberta(false)}
            >
              <IconeFechar />
            </Botao>
          </div>

          <div
            ref={menusRef}
            className="barra-lateral-menus"
            onClick={(evento) => {
              if ((evento.target as HTMLElement).closest('a')) definirGavetaAberta(false)
            }}
          >
            <div className="grupo-nav">
              <div className="grupo-nav-titulo">
                <IconeModulo slot="inicio" />
                <span>Geral</span>
              </div>
              <nav aria-label="Início">
                <LinkMenu to="/">Início</LinkMenu>
                <LinkMenu to="/relatorios">Relatórios</LinkMenu>
                <LinkMenu to="/perfil">Meu perfil</LinkMenu>
                <LinkMenu to="/preferencias">Preferências</LinkMenu>
              </nav>
            </div>

            {!usuario.admin && temPermissao(minhas.detalhe, CONVITES_GERENCIAR) && (
              <div className="grupo-nav">
                <div className="grupo-nav-titulo">
                  <span>Convites</span>
                </div>
                <nav aria-label="Convites">
                  <LinkMenu to="/admin/convites">Convites</LinkMenu>
                </nav>
              </div>
            )}

            {usuario.admin && (
              <div className="grupo-nav">
                <div className="grupo-nav-titulo">
                  <IconeAdministracao />
                  <span>Administração</span>
                </div>
                <nav aria-label="Administração">
                  <LinkMenu to="/admin/convites">Convites</LinkMenu>
                  <LinkMenu to="/admin/usuarios">Usuários</LinkMenu>
                  <LinkMenu to="/admin/cargos">Cargos</LinkMenu>
                  <LinkMenu to="/admin/setores">Setores</LinkMenu>
                  <LinkMenu to="/admin/permissoes">Permissões</LinkMenu>
                </nav>
              </div>
            )}

            {(usuario.admin || usuario.tem_cargo) && (
              <div className="grupo-nav">
                <div className="grupo-nav-titulo">
                  <IconeModulo slot="aprovacoes" />
                  <span>Aprovações</span>
                </div>
                <nav aria-label="Aprovações">
                  <LinkMenu to="/fila">Fila de pendências</LinkMenu>
                  <LinkMenu to="/solicitacoes">Solicitações</LinkMenu>
                  {usuario.admin && <LinkMenu to="/admin/motivos">Motivos de decisão</LinkMenu>}
                </nav>
              </div>
            )}

            <div className="grupo-nav">
              <div className="grupo-nav-titulo">
                <IconeModulo slot="financeiro" />
                <span>Financeiro</span>
              </div>
              <nav aria-label="Financeiro">
                <LinkMenu to="/minhas-cobrancas">Minhas cobranças</LinkMenu>
                {(usuario.admin || usuario.tem_cargo) && (
                  <>
                    <LinkMenu to="/lancamentos">Lançamentos</LinkMenu>
                    <LinkMenu to="/cobrancas">Cobranças</LinkMenu>
                    <LinkMenu to="/recorrencias">Recorrências</LinkMenu>
                    <LinkMenu to="/entradas">Entradas</LinkMenu>
                  </>
                )}
                {usuario.admin && (
                  <LinkMenu to="/configuracao/financeiro">Configuração financeira</LinkMenu>
                )}
              </nav>
            </div>

            {(usuario.admin || usuario.tem_cargo) && (
              <div className="grupo-nav">
                <div className="grupo-nav-titulo">
                  <IconeModulo slot="relatorios" />
                  <span>Saídas e gastos</span>
                </div>
                <nav aria-label="Saídas e gastos">
                  <LinkMenu to="/saidas">Saídas e gastos</LinkMenu>
                  <LinkMenu to="/gastos/novo">Pedir gasto</LinkMenu>
                </nav>
              </div>
            )}

            {(usuario.admin || usuario.tem_cargo) && (
              <div className="grupo-nav">
                <div className="grupo-nav-titulo">
                  <IconeModulo slot="eventos" />
                  <span>Eventos</span>
                </div>
                <nav aria-label="Eventos">
                  <LinkMenu to="/eventos">Calendário</LinkMenu>
                  <LinkMenu to="/eventos/historico">Histórico</LinkMenu>
                  {(usuario.admin || temPermissao(minhas.detalhe, EVENTOS_PROPOR)) && (
                    <LinkMenu to="/eventos/novo">Propor evento</LinkMenu>
                  )}
                  {usuario.admin && (
                    <LinkMenu to="/admin/categorias-de-evento">Categorias de evento</LinkMenu>
                  )}
                </nav>
              </div>
            )}

            {(usuario.admin || usuario.tem_cargo) && (
              <div className="grupo-nav">
                <div className="grupo-nav-titulo">
                  <IconeModulo slot="comunicacao" />
                  <span>Comunicação</span>
                </div>
                <nav aria-label="Comunicação">
                  <LinkMenu to="/feed">Feed</LinkMenu>
                  <LinkMenu to="/documentos">Documentos</LinkMenu>
                  {(usuario.admin || temPermissao(minhas.detalhe, COMUNICACAO_PUBLICAR)) && (
                    <LinkMenu to="/feed/novo">Publicar comunicado</LinkMenu>
                  )}
                  {usuario.admin && (
                    <LinkMenu to="/admin/categorias-de-documento">Categorias de documento</LinkMenu>
                  )}
                </nav>
              </div>
            )}

            {podeGerenciarMarca && (
              <div className="grupo-nav">
                <div className="grupo-nav-titulo">
                  <IconePersonalizacao />
                  <span>Marca</span>
                </div>
                <nav aria-label="Personalização">
                  <LinkMenu to="/admin/marca">Personalização</LinkMenu>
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
            <span className="seletor-tema-rotulo">Tema</span>
            <div className="seletor-tema" role="group" aria-label="Tema visual">
              {ROTULOS_DE_TEMA.map((item) => (
                <button
                  key={item.codigo}
                  type="button"
                  aria-pressed={temaAtual === item.codigo}
                  className={temaAtual === item.codigo ? 'ativo' : undefined}
                  onClick={() => alterarTemaLocal(item.codigo)}
                >
                  {item.rotulo}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div className="conteudo-principal">
          <header className="cabecalho">
            <Botao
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
            <span className="cabecalho-nome">Olá, {usuario.nome}</span>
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
          <Outlet />
        </div>
      </div>
    </ProvedorDeMinhas>
  )
}
