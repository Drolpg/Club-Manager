import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { acesso, type RegistroDoHistorico, type Usuario } from '../api/acesso'
import {
  ACESSO_TOTAL,
  AUTO_APROVAR,
  permissoes,
  type Concessao,
  type DetalheDoUsuario,
  type Item,
  type PermissaoDoCatalogo,
  type TipoDeAlvo,
  type TipoDeItem,
} from '../api/permissoes'
import { Alerta, Campo, CargaDoItem, FalhaComNovaTentativa, Pagina, Selecao } from '../componentes'
import { DA_CLASSIFICACAO, DA_PERMISSAO, DO_ITEM } from '../confirmacoes'
import { dataEHora } from '../formatos'
import {
  Botao,
  CabecalhoDaTabela,
  Cartao,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  EstadoVazio,
  Informacao,
  LinhaDaTabela,
  LinkBotao,
  SeloDeSituacao,
  Tabela,
  TabelaDados,
} from '../ui'
import {
  ROTULO_DO_ALVO,
  descreverOrigem,
  mensagemDoErro,
  mensagemDosErros,
  rotuloDaAcao,
  situacaoDoUsuario,
} from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { useDescarte } from '../useDescarte'
import { useConfirmacao } from '../useConfirmacao'
import { useLista } from '../useLista'
import { useOrdemDasRespostas } from '../useOrdemDasRespostas'
import { AparelhosDoApp } from './AparelhosDoApp'

const TEXTO_DO_ITEM: Record<TipoDeItem, { titulo: string; novo: string }> = {
  cargos: { titulo: 'Cargos', novo: 'Novo cargo' },
  setores: { titulo: 'Setores', novo: 'Novo setor' },
}

/** Cargos e setores têm as mesmas ações; `tipo` vem da rota, que dá a cada um a sua tela (`key`). */
export function CargosESetores({ tipo }: { tipo: TipoDeItem }) {
  const carregar = useCallback(() => permissoes.itens(tipo), [tipo])
  const { itens, erro, definirErro, recarregar, erroDaCarga, tentarDeNovo } = useLista<Item>(carregar)
  const [nome, definirNome] = useState('')
  const protecao = useProtecao()
  const [editando, definirEditando] = useState<{ id: string; nome: string } | null>(null)
  const nomeNovo = useDescarte()
  const formularioDoNome = useId()
  const { pedirConfirmacao, dialogo } = useConfirmacao()
  const texto = TEXTO_DO_ITEM[tipo]

  async function executar(acao: () => Promise<unknown>, depois?: () => void) {
    definirErro(null)
    try {
      await acao()
      depois?.()
      recarregar()
    } catch (falha) {
      definirErro(falha)
    }
  }

  function criar(evento: FormEvent) {
    evento.preventDefault()
    void executar(() => permissoes.criar(tipo, nome), () => {
      definirNome('')
      protecao.terminou()
    })
  }

  function renomear(evento: FormEvent) {
    evento.preventDefault()
    if (!editando) return
    void executar(() => permissoes.renomear(tipo, editando.id, editando.nome), () => {
      nomeNovo.terminou()
      definirEditando(null)
    })
  }

  return (
    <Pagina titulo={texto.titulo} voltar={{ para: '/', texto: 'Voltar' }}>
      <Cartao titulo={texto.novo}>
        <form onSubmit={criar} onChange={protecao.aoPreencher} className="grupo-campos">
          <Campo rotulo={texto.novo} value={nome} aoMudar={definirNome} maxLength={60} />
          <Botao type="submit" variante="primario">
            Criar
          </Botao>
        </form>
      </Cartao>
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erroDaCarga)}</FalhaComNovaTentativa>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      <Tabela>
        <TabelaDados>
          <CabecalhoDaTabela>
            <LinhaDaTabela>
              <ColunaDaTabela>Nome</ColunaDaTabela>
              <ColunaDaTabela>Situação</ColunaDaTabela>
              <ColunaDaTabela>Ações</ColunaDaTabela>
            </LinhaDaTabela>
          </CabecalhoDaTabela>
          <CorpoDaTabela>
            {itens.map((item) => (
              <LinhaDaTabela key={item.id}>
                <CelulaDaTabela rotulo="Nome" principal>
                  {editando?.id === item.id ? (
                    <form id={formularioDoNome} onSubmit={renomear} onChange={nomeNovo.avisos.aoPreencher}>
                      <Campo
                        rotulo="Novo nome"
                        value={editando.nome}
                        aoMudar={(valor) => definirEditando({ id: item.id, nome: valor })}
                        maxLength={60}
                      />
                    </form>
                  ) : (
                    item.nome
                  )}
                </CelulaDaTabela>
                <CelulaDaTabela rotulo="Situação">
                  <SeloDeSituacao tom={item.ativo ? 'ok' : 'neutro'}>
                    {item.ativo ? 'Ativo' : 'Inativo'}
                  </SeloDeSituacao>
                </CelulaDaTabela>
                <CelulaDaTabela rotulo="Ações">
                  <div className="grupo-botoes">
                    {editando?.id === item.id ? (
                      <>
                        <Botao
                          type="submit"
                          form={formularioDoNome}
                          tamanho="pequeno"
                          variante="primario"
                        >
                          Salvar
                        </Botao>
                        <Botao
                          tamanho="pequeno"
                          variante="secundario"
                          onClick={() => {
                            nomeNovo.terminou()
                            definirEditando(null)
                          }}
                        >
                          Cancelar
                        </Botao>
                      </>
                    ) : (
                      <Botao
                        tamanho="pequeno"
                        variante="secundario"
                        onClick={() =>
                          nomeNovo.antesDeDescartar(() => definirEditando({ id: item.id, nome: item.nome }))
                        }
                      >
                        Renomear
                      </Botao>
                    )}
                    {item.ativo ? (
                      <Botao
                        tamanho="pequeno"
                        variante="perigo"
                        onClick={() =>
                          pedirConfirmacao({
                            rotulo: 'Desativar',
                            texto: DO_ITEM.desativar(tipo, item.nome),
                            perigo: true,
                            acao: () => executar(() => permissoes.desativar(tipo, item.id)),
                          })
                        }
                      >
                        Desativar
                      </Botao>
                    ) : (
                      <Botao
                        tamanho="pequeno"
                        variante="secundario"
                        onClick={() =>
                          pedirConfirmacao({
                            rotulo: 'Reativar',
                            texto: DO_ITEM.reativar(tipo, item.nome),
                            acao: () => executar(() => permissoes.reativar(tipo, item.id)),
                          })
                        }
                      >
                        Reativar
                      </Botao>
                    )}
                  </div>
                </CelulaDaTabela>
              </LinhaDaTabela>
            ))}
          </CorpoDaTabela>
        </TabelaDados>
      </Tabela>
      {nomeNovo.dialogo}
      {dialogo}
    </Pagina>
  )
}

interface DadosDePermissoes {
  catalogo: PermissaoDoCatalogo[]
  concessoes: Concessao[]
  cargos: Item[]
  setores: Item[]
  usuarios: Usuario[]
}

function carregarDadosDePermissoes(): Promise<DadosDePermissoes> {
  return Promise.all([
    permissoes.catalogo(),
    permissoes.concessoes(),
    permissoes.itens('cargos'),
    permissoes.itens('setores'),
    acesso.usuarios(),
  ]).then(([catalogo, concessoes, cargos, setores, usuarios]) => ({
    catalogo,
    concessoes,
    cargos,
    setores,
    usuarios,
  }))
}

export function Permissoes() {
  const [dados, definirDados] = useState<DadosDePermissoes | null>(null)
  const [erro, definirErro] = useState<unknown>(null)
  const [erroDaCarga, definirErroDaCarga] = useState<unknown>(null)
  const [aviso, definirAviso] = useState<string | null>(null)
  const [permissao, definirPermissao] = useState('')
  const [tipo, definirTipo] = useState<TipoDeAlvo>('CARGO')
  const [alvoId, definirAlvoId] = useState('')
  const protecao = useProtecao()
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  const pedir = useOrdemDasRespostas()
  const recarregar = useCallback(() => {
    const ehAtual = pedir()
    carregarDadosDePermissoes()
      .then((novos) => {
        if (!ehAtual()) return
        definirDados(novos)
        definirErroDaCarga(null)
      })
      .catch((falha: unknown) => ehAtual() && definirErroDaCarga(falha))
  }, [pedir])
  useEffect(recarregar, [recarregar])

  function tentarDeNovo() {
    definirErroDaCarga(null)
    recarregar()
  }

  const opcoes: { id: string; nome: string }[] =
    dados === null
      ? []
      : tipo === 'CARGO'
        ? dados.cargos.filter((c) => c.ativo)
        : tipo === 'SETOR'
          ? dados.setores.filter((s) => s.ativo)
          : dados.usuarios.filter((u) => u.situacao === 'ATIVO')

  const nomeDaPermissao = (codigo: string) => dados?.catalogo.find((p) => p.codigo === codigo)?.nome ?? codigo

  async function conceder() {
    definirErro(null)
    definirAviso(null)
    try {
      const concessao = await permissoes.conceder(permissao, tipo, alvoId)
      // A API responde igual para criar e para repetir; o site sabe que já existia pela lista que tem.
      if (dados?.concessoes.some((c) => c.id === concessao.id)) definirAviso('Esta concessão já existia.')
      protecao.terminou()
      recarregar()
    } catch (falha) {
      definirErro(falha)
    }
  }

  function pedirParaConceder(evento: FormEvent) {
    evento.preventDefault()
    const alvo = opcoes.find((opcao) => opcao.id === alvoId)?.nome ?? ''
    pedirConfirmacao({
      rotulo: 'Conceder',
      texto: DA_PERMISSAO.conceder(nomeDaPermissao(permissao), alvo),
      acao: conceder,
    })
  }

  async function revogar(concessao: Concessao) {
    definirErro(null)
    definirAviso(null)
    try {
      await permissoes.revogar(concessao.id)
      recarregar()
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <Pagina titulo="Permissões" voltar={{ para: '/', texto: 'Voltar' }}>
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erroDaCarga)}</FalhaComNovaTentativa>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      <Alerta variante="ok">{aviso || null}</Alerta>

      {dados && (
        <>
          <div className="permissoes-duas-colunas">
            <section aria-labelledby="catalogo" className="ds-cartao">
              <header className="ds-cartao-cabecalho">
                <div className="ds-cartao-titulos">
                  <h2 id="catalogo" className="ds-cartao-titulo">
                    Catálogo
                  </h2>
                </div>
              </header>
              <div className="ds-cartao-corpo">
                <ul className="lista-limpa">
                  {dados.catalogo.map((p) => (
                    <li key={p.codigo}>
                      <strong>{p.nome}</strong>: {p.descricao}
                      {p.codigo === AUTO_APROVAR && <Informacao sobre="autoAprovacao" />}
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section aria-labelledby="conceder" className="ds-cartao">
              <header className="ds-cartao-cabecalho">
                <div className="ds-cartao-titulos">
                  <h2 id="conceder" className="ds-cartao-titulo">
                    Conceder uma permissão
                  </h2>
                </div>
              </header>
              <div className="ds-cartao-corpo">
                <form onSubmit={pedirParaConceder} onChange={protecao.aoPreencher} className="pilha">
                  <Selecao rotulo="Permissão" value={permissao} aoMudar={definirPermissao} required>
                    <option value="">Escolha…</option>
                    {dados.catalogo.map((p) => (
                      <option key={p.codigo} value={p.codigo}>
                        {p.nome}
                      </option>
                    ))}
                  </Selecao>
                  <Selecao
                    rotulo="Conceder a"
                    value={tipo}
                    aoMudar={(valor) => {
                      definirTipo(valor as TipoDeAlvo)
                      definirAlvoId('')
                    }}
                  >
                    <option value="CARGO">Um cargo</option>
                    <option value="SETOR">Um setor</option>
                    <option value="USUARIO">Uma pessoa</option>
                  </Selecao>
                  <Selecao rotulo={ROTULO_DO_ALVO[tipo]} value={alvoId} aoMudar={definirAlvoId} required>
                    <option value="">Escolha…</option>
                    {opcoes.map((opcao) => (
                      <option key={opcao.id} value={opcao.id}>
                        {opcao.nome}
                      </option>
                    ))}
                  </Selecao>
                  <div className="grupo-botoes">
                    <Botao type="submit" variante="primario">
                      Conceder
                    </Botao>
                  </div>
                </form>
              </div>
            </section>
          </div>

          <section aria-labelledby="ativas" className="ds-cartao">
            <header className="ds-cartao-cabecalho">
              <div className="ds-cartao-titulos">
                <h2 id="ativas" className="ds-cartao-titulo">
                  Concessões ativas
                </h2>
              </div>
            </header>
            <div className="ds-cartao-corpo">
              <Tabela>
                <TabelaDados>
                  <CabecalhoDaTabela>
                    <LinhaDaTabela>
                      <ColunaDaTabela>Permissão</ColunaDaTabela>
                      <ColunaDaTabela>Concedida a</ColunaDaTabela>
                      <ColunaDaTabela className="col-data">Desde</ColunaDaTabela>
                      <ColunaDaTabela>Ações</ColunaDaTabela>
                    </LinhaDaTabela>
                  </CabecalhoDaTabela>
                  <CorpoDaTabela>
                    {dados.concessoes.map((concessao) => (
                      <LinhaDaTabela key={concessao.id}>
                        <CelulaDaTabela rotulo="Permissão" principal>
                          {nomeDaPermissao(concessao.permissao)}
                        </CelulaDaTabela>
                        <CelulaDaTabela rotulo="Concedida a">
                          {ROTULO_DO_ALVO[concessao.alvo_tipo]}: {concessao.alvo.nome}
                        </CelulaDaTabela>
                        <CelulaDaTabela rotulo="Desde" className="col-data">
                          {dataEHora.format(new Date(concessao.concedida_em))}
                        </CelulaDaTabela>
                        <CelulaDaTabela rotulo="Ações">
                          <Botao
                            tamanho="pequeno"
                            variante="perigo"
                            onClick={() =>
                              pedirConfirmacao({
                                rotulo: 'Revogar',
                                texto: DA_PERMISSAO.revogar(nomeDaPermissao(concessao.permissao)),
                                perigo: true,
                                acao: () => revogar(concessao),
                              })
                            }
                          >
                            Revogar
                          </Botao>
                        </CelulaDaTabela>
                      </LinhaDaTabela>
                    ))}
                  </CorpoDaTabela>
                </TabelaDados>
              </Tabela>
            </div>
          </section>
        </>
      )}
      {dialogo}
    </Pagina>
  )
}

interface DadosDoUsuario {
  detalhe: DetalheDoUsuario
  cargos: Item[]
  setores: Item[]
  usuario: Usuario | null
  acessoTotal: Concessao | null
  historico: RegistroDoHistorico[]
}

function carregarDadosDoUsuario(id: string): Promise<DadosDoUsuario> {
  return Promise.all([
    permissoes.detalheDoUsuario(id),
    permissoes.itens('cargos'),
    permissoes.itens('setores'),
    acesso.usuarios(),
    permissoes.concessoes(),
    acesso.historicoDeUsuario(id),
  ]).then(([detalhe, cargos, setores, usuarios, concessoes, historico]) => ({
    detalhe,
    cargos,
    setores,
    usuario: usuarios.find((u) => u.id === id) ?? null,
    acessoTotal:
      concessoes.find(
        (c) => c.permissao === ACESSO_TOTAL && c.alvo_tipo === 'USUARIO' && c.alvo.id === id,
      ) ?? null,
    historico,
  }))
}

interface Classificacao {
  cargoId: string
  setorIds: string[]
}

export function UsuarioDetalhe() {
  const { id = '' } = useParams()
  const [dados, definirDados] = useState<DadosDoUsuario | null>(null)
  const [erro, definirErro] = useState<unknown>(null)
  // O que a pessoa escolheu e a recarga não pode desfazer. Sem escolha, vale o que veio da API.
  const [escolha, definirEscolha] = useState<Classificacao | null>(null)
  const idDosSetores = useId()
  const escolhaSalva = useRef<Classificacao | null>(null)
  const [salva, definirSalva] = useState(false)
  const protecao = useProtecao()
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  const { cargoId, setorIds }: Classificacao = escolha ?? {
    cargoId: dados?.detalhe.cargo?.id ?? '',
    setorIds: dados?.detalhe.setores.map((s) => s.id) ?? [],
  }

  // Só vale a carga mais recente: a que chega atrasada traria de volta a classificação antiga.
  const ultimaCarga = useRef(0)

  const recarregar = useCallback(() => {
    ultimaCarga.current += 1
    const esta = ultimaCarga.current
    carregarDadosDoUsuario(id)
      .then((carregados) => {
        if (esta !== ultimaCarga.current) return
        definirDados(carregados)
        // A escolha já salva dá lugar ao que veio da API; a feita depois dela continua.
        definirEscolha((atual) => (atual === escolhaSalva.current ? null : atual))
      })
      .catch((falha: unknown) => {
        if (esta === ultimaCarga.current) definirErro(falha)
      })
  }, [id])
  useEffect(recarregar, [recarregar])

  function tentarDeNovo() {
    definirErro(null)
    recarregar()
  }

  async function executar(acao: () => Promise<unknown>) {
    definirErro(null)
    try {
      await acao()
      recarregar()
    } catch (falha) {
      definirErro(falha)
    }
  }

  const ativo = dados?.usuario?.situacao === 'ATIVO'
  const anonimizado = dados?.usuario?.anonimizado === true
  const nome = dados?.usuario?.nome ?? 'Usuário'

  function classificar(evento: FormEvent) {
    evento.preventDefault()
    definirSalva(false)
    pedirConfirmacao({
      rotulo: 'Salvar classificação',
      texto: cargoId ? DA_CLASSIFICACAO.salvar(nome) : DA_CLASSIFICACAO.tirarCargo(nome),
      // Sem cargo não há setores: a API recusa setores sem cargo, então o site nem os envia.
      acao: () =>
        executar(async () => {
          await permissoes.classificar(id, cargoId || null, cargoId ? setorIds : [])
          escolhaSalva.current = escolha
          definirSalva(true)
          protecao.terminou()
        }),
    })
  }

  function alternarSetor(setorId: string, marcado: boolean) {
    const novos = marcado ? [...setorIds, setorId] : setorIds.filter((s) => s !== setorId)
    definirEscolha({ cargoId, setorIds: novos })
  }

  return (
    <Pagina
      titulo={nome}
      voltar={{ para: '/admin/usuarios', texto: 'Voltar' }}
      acoes={<LinkBotao to={`/admin/usuarios/${id}/perfil`}>Ver perfil</LinkBotao>}
    >
      {dados ? (
        <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      ) : (
        <CargaDoItem falha={erro} aoTentar={tentarDeNovo} />
      )}
      {dados && (
        <>
          <div className="grupo-botoes">
            {dados.usuario && (
              <SeloDeSituacao tom={dados.usuario.situacao === 'ATIVO' ? 'ok' : 'neutro'}>
                {situacaoDoUsuario(dados.usuario)}
              </SeloDeSituacao>
            )}
            {dados.usuario?.admin && <SeloDeSituacao tom="marca">Admin</SeloDeSituacao>}
          </div>

          <section aria-labelledby="classificacao" className="ds-cartao">
            <header className="ds-cartao-cabecalho">
              <div className="ds-cartao-titulos">
                <h2 id="classificacao" className="ds-cartao-titulo">
                  Classificação
                </h2>
              </div>
            </header>
            <div className="ds-cartao-corpo">
              {ativo ? (
                <form onSubmit={classificar} onChange={protecao.aoPreencher} className="pilha">
                  <Selecao
                    rotulo="Cargo"
                    explicacao="cargo"
                    value={cargoId}
                    aoMudar={(cargo) => definirEscolha({ cargoId: cargo, setorIds })}
                  >
                    <option value="">Sem cargo</option>
                    {dados.cargos
                      .filter((c) => c.ativo || c.id === dados.detalhe.cargo?.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                  </Selecao>
                  <fieldset disabled={!cargoId} aria-labelledby={idDosSetores}>
                    <legend>
                      <span id={idDosSetores}>Setores</span>
                      <Informacao sobre="setor" />
                    </legend>
                    <div className="grupo-opcoes">
                      {/* O inativo só aparece para quem ainda o tem: sem isso, não haveria como tirá-lo. */}
                      {dados.setores
                        .filter((s) => s.ativo || dados.detalhe.setores.some((atual) => atual.id === s.id))
                        .map((s) => (
                          <label key={s.id} className="opcao">
                            <input
                              type="checkbox"
                              checked={cargoId !== '' && setorIds.includes(s.id)}
                              onChange={(evento) => alternarSetor(s.id, evento.target.checked)}
                            />
                            <span>{s.ativo ? s.nome : `${s.nome} (inativo)`}</span>
                          </label>
                        ))}
                    </div>
                  </fieldset>
                  <div className="grupo-botoes">
                    <Botao type="submit" variante="primario">
                      Salvar classificação
                    </Botao>
                  </div>
                  <Alerta variante="ok">{salva ? 'Classificação salva.' : null}</Alerta>
                </form>
              ) : (
                <p>
                  {anonimizado
                    ? 'Uma conta anonimizada não pode ser classificada.'
                    : 'Só usuário ativo pode ser classificado.'}
                </p>
              )}
            </div>
          </section>

          <section aria-labelledby="permissoes-do-usuario" className="ds-cartao">
            <header className="ds-cartao-cabecalho">
              <div className="ds-cartao-titulos">
                <h2 id="permissoes-do-usuario" className="ds-cartao-titulo">
                  Permissões
                </h2>
              </div>
            </header>
            <div className="ds-cartao-corpo pilha">
              {dados.detalhe.permissoes.length === 0 ? (
                <EstadoVazio>Nenhuma permissão.</EstadoVazio>
              ) : (
                <ul className="lista-limpa">
                  {dados.detalhe.permissoes.map((p) => (
                    <li key={p.codigo}>
                      <strong>{p.nome}</strong>: {p.origens.map(descreverOrigem).join('; ')}
                    </li>
                  ))}
                </ul>
              )}
              <p>
                Acesso total: {dados.acessoTotal ? 'concedido' : 'não concedido'}.
                <Informacao sobre="acessoTotal" />
              </p>
              {!anonimizado && (
                <div className="grupo-botoes">
                  {dados.acessoTotal ? (
                    <Botao
                      variante="perigo"
                      onClick={() =>
                        pedirConfirmacao({
                          rotulo: 'Revogar acesso total',
                          texto: DA_PERMISSAO.revogarAcessoTotal(nome),
                          perigo: true,
                          acao: () => executar(() => permissoes.revogar(dados.acessoTotal?.id ?? '')),
                        })
                      }
                    >
                      Revogar acesso total
                    </Botao>
                  ) : (
                    <Botao
                      variante="secundario"
                      onClick={() =>
                        pedirConfirmacao({
                          rotulo: 'Conceder acesso total',
                          texto: DA_PERMISSAO.concederAcessoTotal(nome),
                          acao: () => executar(() => permissoes.conceder(ACESSO_TOTAL, 'USUARIO', id)),
                        })
                      }
                    >
                      Conceder acesso total
                    </Botao>
                  )}
                </div>
              )}
            </div>
          </section>

          {dados.usuario && !anonimizado && <AparelhosDoApp key={id} outro={dados.usuario} />}

          <section aria-labelledby="historico" className="ds-cartao">
            <header className="ds-cartao-cabecalho">
              <div className="ds-cartao-titulos">
                <h2 id="historico" className="ds-cartao-titulo">
                  Histórico
                </h2>
              </div>
            </header>
            <div className="ds-cartao-corpo">
              <Tabela>
                <TabelaDados>
                  <CabecalhoDaTabela>
                    <LinhaDaTabela>
                      <ColunaDaTabela>Ação</ColunaDaTabela>
                      <ColunaDaTabela>Quem</ColunaDaTabela>
                      <ColunaDaTabela className="col-data">Quando</ColunaDaTabela>
                    </LinhaDaTabela>
                  </CabecalhoDaTabela>
                  <CorpoDaTabela>
                    {dados.historico.map((registro) => (
                      <LinhaDaTabela key={`${registro.criado_em}-${registro.acao}`}>
                        <CelulaDaTabela rotulo="Ação" principal>
                          {rotuloDaAcao(registro.acao)}
                        </CelulaDaTabela>
                        <CelulaDaTabela rotulo="Quem">{registro.ator?.nome ?? 'Sistema'}</CelulaDaTabela>
                        <CelulaDaTabela rotulo="Quando" className="col-data">
                          {dataEHora.format(new Date(registro.criado_em))}
                        </CelulaDaTabela>
                      </LinhaDaTabela>
                    ))}
                  </CorpoDaTabela>
                </TabelaDados>
              </Tabela>
            </div>
          </section>
        </>
      )}
      {dialogo}
    </Pagina>
  )
}
