import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  acesso,
  type AcaoDeUsuario,
  type Convite,
  type ConviteGerado,
  type FiltrosDeUsuarios,
  type Usuario,
} from '../api/acesso'
import { ApiError } from '../api/client'
import { CampoParaCopiar } from '../CampoParaCopiar'
import { BuscaDaLista, ResultadoDaBusca } from '../CampoDeBusca'
import { Alerta, FalhaComNovaTentativa, Pagina, Selecao } from '../componentes'
import {
  CADASTRO_EXCLUIDO,
  CADASTRO_JA_SAIU,
  DO_CONVITE,
  DO_USUARIO,
  EXCLUIR_CADASTRO,
  REENVIAR_VERIFICACAO,
  VERIFICACAO_REENVIADA,
} from '../confirmacoes'
import { CORRECOES, ROTULO_DA_CORRECAO, type Correcao } from '../correcoes'
import { dataEHora, diaEHora } from '../formatos'
import { SITUACAO_DO_CONVITE, SITUACAO_DO_USUARIO, mensagemDoErro, mensagemDosErros, situacaoDoUsuario } from '../mensagens'
import { useSessao } from '../sessao'
import { tomDaSituacao } from '../situacoes'
import {
  BarraDeFiltros,
  Botao,
  CabecalhoDaTabela,
  Cartao,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  LinhaDaTabela,
  SeloDeSituacao,
  Tabela,
  TabelaDados,
} from '../ui'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useConfirmacao } from '../useConfirmacao'
import { lerFiltros, useFiltroDaUrl } from '../useFiltroDaUrl'
import { useLista } from '../useLista'
import { useLugarNaLista } from '../useLugarNaLista'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { AnonimizarConta } from './AnonimizarConta'
import { CorrecaoDaConta } from './CorrecaoDaConta'

export function Convites() {
  const { itens, erro, definirErro, recarregar, erroDaCarga, tentarDeNovo } =
    useLista<Convite>(acesso.convites)
  const chave = useChaveDeEnvio()
  const [link, definirLink] = useState<string | null>(null)
  const { enviando, travar } = useTravaDeEnvio()
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  function executar(acao: () => Promise<Convite | ConviteGerado>) {
    return travar(async () => {
      definirErro(null)
      try {
        const resultado = await acao()
        // Só gerar e regenerar devolvem o link.
        definirLink('link' in resultado ? resultado.link : null)
        recarregar()
      } catch (falha) {
        definirErro(falha)
        // O convite do envio que ficou sem resposta existe, mas a lista na tela é a de antes dele.
        if (falha instanceof ApiError && falha.code === 'ENVIO_JA_REGISTRADO') recarregar()
      }
    })
  }

  return (
    <Pagina
      titulo="Convites"
      voltar={{ para: '/', texto: 'Voltar' }}
      acoes={
        <Botao
          type="button"
          variante="primario"
          disabled={enviando}
          onClick={() => void executar(() => acesso.gerarConvite(chave))}
        >
          Gerar convite
        </Botao>
      }
    >
      {link && (
        <Cartao className="aviso">
          <p>
            Copie o link e envie ao convidado. Ele só aparece agora, vale 24 horas e serve para um
            cadastro.
          </p>
          <CampoParaCopiar
            key={link}
            rotulo="Link do convite"
            valor={link}
            botao="Copiar link"
            copiado="Link copiado."
          />
        </Cartao>
      )}
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erroDaCarga)}</FalhaComNovaTentativa>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      <Tabela>
        <TabelaDados aria-label="Convites">
          <CabecalhoDaTabela>
            <LinhaDaTabela>
              <ColunaDaTabela>Situação</ColunaDaTabela>
              <ColunaDaTabela>Gerado por</ColunaDaTabela>
              <ColunaDaTabela>Gerado em</ColunaDaTabela>
              <ColunaDaTabela>Expira em</ColunaDaTabela>
              <ColunaDaTabela>Ações</ColunaDaTabela>
            </LinhaDaTabela>
          </CabecalhoDaTabela>
          <CorpoDaTabela>
            {itens.map((convite) => (
              <LinhaDaTabela key={convite.id}>
                <CelulaDaTabela rotulo="Situação" principal>
                  <SeloDeSituacao tom={tomDaSituacao(convite.situacao)}>
                    {SITUACAO_DO_CONVITE[convite.situacao]}
                  </SeloDeSituacao>
                </CelulaDaTabela>
                <CelulaDaTabela rotulo="Gerado por">{convite.gerado_por.nome}</CelulaDaTabela>
                <CelulaDaTabela rotulo="Gerado em" className="col-data">
                  {dataEHora.format(new Date(convite.gerado_em))}
                </CelulaDaTabela>
                <CelulaDaTabela rotulo="Expira em" className="col-data">
                  {dataEHora.format(new Date(convite.expira_em))}
                </CelulaDaTabela>
                <CelulaDaTabela rotulo="Ações">
                  <div className="grupo-opcoes">
                    {convite.situacao === 'ATIVO' && (
                      <Botao
                        type="button"
                        variante="perigo"
                        tamanho="pequeno"
                        disabled={enviando}
                        onClick={() =>
                          pedirConfirmacao({
                            rotulo: 'Revogar',
                            texto: DO_CONVITE.revogar,
                            perigo: true,
                            acao: () => executar(() => acesso.revogarConvite(convite.id)),
                          })
                        }
                      >
                        Revogar
                      </Botao>
                    )}
                    {(convite.situacao === 'ATIVO' || convite.situacao === 'EXPIRADO') && (
                      <Botao
                        type="button"
                        tamanho="pequeno"
                        disabled={enviando}
                        onClick={() =>
                          pedirConfirmacao({
                            rotulo: 'Regenerar',
                            texto: DO_CONVITE.regenerar,
                            acao: () => executar(() => acesso.regenerarConvite(convite.id)),
                          })
                        }
                      >
                        Regenerar
                      </Botao>
                    )}
                  </div>
                </CelulaDaTabela>
              </LinhaDaTabela>
            ))}
          </CorpoDaTabela>
        </TabelaDados>
      </Tabela>
      {dialogo}
    </Pagina>
  )
}

const ROTULO_DA_ACAO: Record<AcaoDeUsuario, string> = {
  desativar: 'Desativar',
  reativar: 'Reativar',
  'tornar-admin': 'Tornar admin',
  'remover-admin': 'Tirar o papel de admin',
}

const tiraAcesso = (acao: AcaoDeUsuario) => acao === 'desativar' || acao === 'remover-admin'

function acoesPara(usuario: Usuario): AcaoDeUsuario[] {
  if (usuario.anonimizado) return []
  if (usuario.situacao === 'INATIVO') return ['reativar']
  if (usuario.situacao !== 'ATIVO') return []
  return ['desativar', usuario.admin ? 'remover-admin' : 'tornar-admin']
}

const REENVIAR = 'reenviar_verificacao'
const EXCLUIR = 'excluir_cadastro'

/** Os textos gerais destes códigos falam de quem está entrando no site e de um link errado. */
const RECUSAS: Record<string, string> = {
  MUITAS_TENTATIVAS: 'Muitos envios na última hora. Espere para pedir de novo.',
  NOT_FOUND: CADASTRO_JA_SAIU,
}

const motivoDaFalha = (falha: unknown) =>
  (falha instanceof ApiError && RECUSAS[falha.code]) || mensagemDoErro(falha)

/** Até quando a pessoa pode verificar o e-mail. Vencido o prazo, a API não oferece mais o reenvio. */
function PrazoDaVerificacao({ usuario }: { usuario: Usuario }) {
  if (!usuario.verificar_ate) return null
  return (
    <small>
      {usuario.acoes?.includes(EXCLUIR) && !usuario.acoes.includes(REENVIAR)
        ? 'O prazo para verificar acabou.'
        : `Verificar até ${diaEHora(usuario.verificar_ate)}`}
    </small>
  )
}

const idDoLink = (usuario: Usuario) => `usuario-${usuario.id}`

/** A lista de usuários vem inteira, sem páginas. */
const NADA_A_CARREGAR = () => {}

/** Pode ter nome ou e-mail: não vai para a URL, que fica no histórico do navegador. */
const NA_MEMORIA = ['busca'] as const

function filtrosDaUrl(parametros: URLSearchParams): FiltrosDeUsuarios {
  return {
    ...lerFiltros(parametros).codigo<'situacao', Usuario['situacao']>(
      'situacao',
      SITUACAO_DO_USUARIO as Record<Usuario['situacao'], string>,
    ),
  }
}

export function Usuarios() {
  const { usuario: eu, recarregar: recarregarSessao } = useSessao()
  const [emCorrecao, definirEmCorrecao] = useState<{ usuario: Usuario; correcao: Correcao } | null>(null)
  const [emAnonimizacao, definirEmAnonimizacao] = useState<Usuario | null>(null)
  const anonimizada = useRef<Usuario | null>(null)
  const [aviso, definirAviso] = useState('')
  const [filtros, definirFiltros] = useFiltroDaUrl(filtrosDaUrl, NA_MEMORIA)
  const carregar = useCallback(() => acesso.usuarios(filtros), [filtros])
  const { itens, pronta, erro, definirErro, recarregar, erroDaCarga, tentarDeNovo } =
    useLista<Usuario>(carregar)
  const { pedirConfirmacao, dialogo } = useConfirmacao()
  useLugarNaLista({
    itens: itens.length,
    temMais: false,
    carregando: false,
    carregarSeguinte: NADA_A_CARREGAR,
  })

  // O botão que abriu o diálogo some com a ação: sem isto, o foco voltaria ao começo da página.
  useEffect(() => {
    if (!emAnonimizacao && anonimizada.current && document.activeElement === document.body) {
      document.getElementById(idDoLink(anonimizada.current))?.focus()
    }
    anonimizada.current = emAnonimizacao
  }, [emAnonimizacao])

  async function executar(usuario: Usuario, acao: AcaoDeUsuario) {
    definirErro(null)
    definirAviso('')
    try {
      await acesso.acaoDeUsuario(usuario.id, acao)
      recarregar()
    } catch (falha) {
      definirErro(falha)
    }
  }

  /** Sobre quem aguarda verificação: a recusa quer dizer que a lista da tela já é antiga. */
  async function resolverCadastro(acao: () => Promise<null>, feito: string) {
    definirErro(null)
    definirAviso('')
    try {
      await acao()
      definirAviso(feito)
    } catch (falha) {
      definirErro(falha)
    }
    recarregar()
  }

  const pedirReenvio = (usuario: Usuario) =>
    pedirConfirmacao({
      rotulo: 'Reenviar o link',
      texto: REENVIAR_VERIFICACAO(usuario.nome, usuario.email, diaEHora(usuario.verificar_ate ?? '')),
      acao: () =>
        resolverCadastro(() => acesso.reenviarVerificacaoDe(usuario.id), VERIFICACAO_REENVIADA(usuario.email)),
    })

  const pedirExclusao = (usuario: Usuario) =>
    pedirConfirmacao({
      rotulo: 'Excluir cadastro',
      texto: EXCLUIR_CADASTRO(usuario.nome),
      perigo: true,
      acao: () => resolverCadastro(() => acesso.excluirCadastro(usuario.id), CADASTRO_EXCLUIDO),
    })

  function corrigiu() {
    recarregar()
    // O nome de quem está logado aparece também na moldura.
    if (emCorrecao?.usuario.id === eu?.id) void recarregarSessao()
  }

  return (
    <Pagina titulo="Usuários" voltar={{ para: '/', texto: 'Voltar' }}>
      <BarraDeFiltros ativos={[filtros.busca, filtros.situacao].filter(Boolean).length}>
        <BuscaDaLista
          rotulo="Buscar por nome, usuário ou e-mail"
          valor={filtros.busca}
          aoBuscar={(busca) => definirFiltros({ ...filtros, busca })}
        />
        <Selecao
          rotulo="Situação"
          value={filtros.situacao ?? ''}
          aoMudar={(situacao) =>
            definirFiltros({
              ...filtros,
              situacao: (situacao || undefined) as Usuario['situacao'] | undefined,
            })
          }
        >
          <option value="">Todas</option>
          {Object.entries(SITUACAO_DO_USUARIO).map(([codigo, rotulo]) => (
            <option key={codigo} value={codigo}>
              {rotulo}
            </option>
          ))}
        </Selecao>
      </BarraDeFiltros>
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erroDaCarga)}</FalhaComNovaTentativa>
      <Alerta>{erro ? motivoDaFalha(erro) : null}</Alerta>
      <Alerta variante="ok">{aviso || null}</Alerta>
      <ResultadoDaBusca
        busca={filtros.busca}
        quantos={itens.length}
        pronta={pronta}
        vazio="Nenhum usuário encontrado."
        filtros={filtros}
        aoLimpar={() => definirFiltros({})}
        orientacao="Quem aceita um convite aparece aqui. Para começar, gere um em Convites."
      />
      <Tabela>
        <TabelaDados aria-label="Usuários">
          <CabecalhoDaTabela>
            <LinhaDaTabela>
              <ColunaDaTabela>Nome</ColunaDaTabela>
              <ColunaDaTabela>Nome de usuário</ColunaDaTabela>
              <ColunaDaTabela>Situação</ColunaDaTabela>
              <ColunaDaTabela>Papel</ColunaDaTabela>
              <ColunaDaTabela>Cargo</ColunaDaTabela>
              <ColunaDaTabela>Ações</ColunaDaTabela>
            </LinhaDaTabela>
          </CabecalhoDaTabela>
          <CorpoDaTabela>
            {itens.map((usuario) => (
              <LinhaDaTabela key={usuario.id}>
                <CelulaDaTabela rotulo="Nome" principal>
                  <Link id={idDoLink(usuario)} to={`/admin/usuarios/${usuario.id}`}>
                    {usuario.nome}
                  </Link>
                </CelulaDaTabela>
                <CelulaDaTabela rotulo="Nome de usuário">{usuario.nome_de_usuario}</CelulaDaTabela>
                <CelulaDaTabela rotulo="Situação">
                  <div className="situacao-com-data">
                    <SeloDeSituacao tom={usuario.situacao === 'ATIVO' ? 'ok' : 'neutro'}>
                      {situacaoDoUsuario(usuario)}
                    </SeloDeSituacao>
                    <PrazoDaVerificacao usuario={usuario} />
                  </div>
                </CelulaDaTabela>
                <CelulaDaTabela rotulo="Papel">{usuario.admin ? 'Admin' : 'Diretor'}</CelulaDaTabela>
                <CelulaDaTabela rotulo="Cargo">
                  {usuario.tem_cargo ? 'Com cargo' : 'Sem cargo'}
                </CelulaDaTabela>
                <CelulaDaTabela rotulo="Ações">
                  <div className="grupo-opcoes">
                    {/* Ninguém desativa a si mesmo nem tira o próprio papel;
                        a API recusa de qualquer jeito. */}
                    {usuario.id !== eu?.id &&
                      acoesPara(usuario).map((acao) => (
                        <Botao
                          key={acao}
                          type="button"
                          variante={tiraAcesso(acao) ? 'perigo' : 'secundario'}
                          tamanho="pequeno"
                          onClick={() =>
                            pedirConfirmacao({
                              rotulo: ROTULO_DA_ACAO[acao],
                              texto: DO_USUARIO[acao](usuario.nome),
                              perigo: tiraAcesso(acao),
                              acao: () => executar(usuario, acao),
                            })
                          }
                        >
                          {ROTULO_DA_ACAO[acao]}
                        </Botao>
                      ))}
                    {CORRECOES.filter((correcao) => usuario.acoes?.includes(correcao)).map((correcao) => (
                      <Botao
                        key={correcao}
                        type="button"
                        tamanho="pequeno"
                        aria-label={`${ROTULO_DA_CORRECAO[correcao]} de ${usuario.nome}`}
                        onClick={() => definirEmCorrecao({ usuario, correcao })}
                      >
                        {ROTULO_DA_CORRECAO[correcao]}
                      </Botao>
                    ))}
                    {usuario.acoes?.includes(REENVIAR) && (
                      <Botao
                        type="button"
                        tamanho="pequeno"
                        aria-label={`Reenviar o link de verificação de ${usuario.nome}`}
                        onClick={() => pedirReenvio(usuario)}
                      >
                        Reenviar o link
                      </Botao>
                    )}
                    {usuario.acoes?.includes(EXCLUIR) && (
                      <Botao
                        type="button"
                        variante="perigo"
                        tamanho="pequeno"
                        aria-label={`Excluir o cadastro de ${usuario.nome}`}
                        onClick={() => pedirExclusao(usuario)}
                      >
                        Excluir cadastro
                      </Botao>
                    )}
                    {usuario.acoes?.includes('anonimizar') && (
                      <Botao
                        variante="perigo"
                        tamanho="pequeno"
                        aria-label={`Anonimizar a conta de ${usuario.nome}`}
                        onClick={() => definirEmAnonimizacao(usuario)}
                      >
                        Anonimizar
                      </Botao>
                    )}
                  </div>
                </CelulaDaTabela>
              </LinhaDaTabela>
            ))}
          </CorpoDaTabela>
        </TabelaDados>
      </Tabela>
      {emCorrecao && (
        <CorrecaoDaConta {...emCorrecao} aoCorrigir={corrigiu} aoFechar={() => definirEmCorrecao(null)} />
      )}
      {emAnonimizacao && (
        <AnonimizarConta
          usuario={emAnonimizacao}
          aoMudar={recarregar}
          aoFechar={() => definirEmAnonimizacao(null)}
        />
      )}
      {dialogo}
    </Pagina>
  )
}
