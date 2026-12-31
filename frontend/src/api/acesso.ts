import type { GuardadorDeChave } from './chaveDeEnvio'
import { apiDelete, apiGet, apiPost, apiPostComChave, consultarSessao } from './client'

export interface Usuario {
  id: string
  nome: string
  nome_de_usuario: string
  email: string
  admin: boolean
  situacao: 'AGUARDANDO_VERIFICACAO' | 'ATIVO' | 'INATIVO'
  tem_cargo: boolean
  /** O que quem consulta pode fazer com esta conta. Só vem na lista de usuários. */
  acoes?: string[]
  /** Até quando quem aguarda verificação pode confirmar o e-mail. Só vem na lista de usuários. */
  verificar_ate?: string | null
  /** Os dados da pessoa saíram a pedido dela. Só vem na lista de usuários. */
  anonimizado?: boolean
}

export interface PedidoDeAnonimizacao {
  /** O dia em que a pessoa pediu, em AAAA-MM-DD. */
  pedido_em: string
  /** O da conta, digitado para confirmar. */
  nome_de_usuario: string
  /** A de quem está pedindo. */
  senha: string
}

export interface TrocaDeEmail {
  /** Falso no pedido feito no servidor, para quem perdeu o acesso. */
  exige_senha: boolean
  email_novo: string
}

export interface FiltrosDeUsuarios {
  /** No nome, no nome de usuário e no e-mail. */
  busca?: string
  situacao?: Usuario['situacao']
}

export interface Convite {
  id: string
  situacao: 'ATIVO' | 'USADO' | 'EXPIRADO' | 'REVOGADO'
  gerado_por: { id: string; nome: string }
  gerado_em: string
  expira_em: string
  usado_em: string | null
  revogado_em: string | null
}

export interface ConviteGerado extends Convite {
  link: string
}

export interface DadosDeCadastro {
  token: string
  nome: string
  nome_de_usuario: string
  telefone: string
  email: string
  senha: string
}

export interface RegistroDoHistorico {
  acao: string
  ator: { id: string; nome: string } | null
  justificativa: string
  criado_em: string
}

export type AcaoDeUsuario = 'desativar' | 'reativar' | 'tornar-admin' | 'remover-admin'

export interface SessaoDoAplicativo {
  id: string
  plataforma: 'ANDROID' | 'IOS'
  modelo: string
  criada_em: string
  ultimo_uso_em: string
  atual: boolean
}

interface Sessao {
  usuario: Usuario | null
}

const base = '/acesso'

/** As sessões do aplicativo: as próprias ou, com o ID, as de outro usuário (só o admin). */
const sessoesDe = (usuarioId?: string) =>
  `${base}${usuarioId ? `/usuarios/${usuarioId}` : ''}/sessoes-do-aplicativo`

export const acesso = {
  configuracao: () => apiGet<{ google_client_id: string | null }>(`${base}/configuracao/`),
  sessao: () => consultarSessao<Sessao>(),
  entrar: (identificador: string, senha: string) => apiPost<Sessao>(`${base}/sessao/`, { identificador, senha }),
  entrarComGoogle: (credencial: string) => apiPost<Sessao>(`${base}/sessao/google/`, { credencial }),
  sair: () => apiDelete<null>(`${base}/sessao/`),

  consultarConvite: (token: string) => apiPost<null>(`${base}/convites/consultar/`, { token }),
  cadastrar: (dados: DadosDeCadastro) => apiPost<{ situacao: string }>(`${base}/cadastros/`, dados),
  cadastrarComGoogle: (dados: Omit<DadosDeCadastro, 'email'> & { credencial: string }) =>
    apiPost<Sessao>(`${base}/cadastros/google/`, dados),
  verificar: (token: string) => apiPost<null>(`${base}/verificacoes/`, { token }),
  reenviarVerificacao: (identificador: string) =>
    apiPost<null>(`${base}/verificacoes/reenviar/`, { identificador }),

  recuperarSenha: (email: string) => apiPost<null>(`${base}/senhas/recuperar/`, { email }),
  redefinirSenha: (token: string, senha: string) => apiPost<null>(`${base}/senhas/redefinir/`, { token, senha }),

  convites: () => apiGet<Convite[]>(`${base}/convites/`),
  gerarConvite: (chave: GuardadorDeChave) => apiPostComChave<ConviteGerado>(chave, `${base}/convites/`),
  regenerarConvite: (id: string) => apiPost<ConviteGerado>(`${base}/convites/${id}/regenerar/`),
  revogarConvite: (id: string) => apiPost<Convite>(`${base}/convites/${id}/revogar/`),

  alterarTelefone: (telefone: string) =>
    apiPost<{ telefone: string }>(`${base}/telefone/`, { telefone }),

  sessoesDoAplicativo: (usuarioId?: string) => apiGet<SessaoDoAplicativo[]>(`${sessoesDe(usuarioId)}/`),
  encerrarSessaoDoAplicativo: (sessaoId: string, usuarioId?: string) =>
    apiPost<null>(`${sessoesDe(usuarioId)}/${sessaoId}/encerrar/`),
  encerrarSessoesDoAplicativo: (usuarioId?: string) =>
    apiPost<{ encerradas: number }>(`${sessoesDe(usuarioId)}/encerrar-todas/`),

  usuarios: ({ busca, situacao }: FiltrosDeUsuarios = {}) => {
    const parametros = new URLSearchParams()
    if (busca) parametros.set('busca', busca)
    if (situacao) parametros.set('situacao', situacao)
    return apiGet<Usuario[]>(`${base}/usuarios/${parametros.size ? `?${parametros}` : ''}`)
  },
  acaoDeUsuario: (id: string, acao: AcaoDeUsuario) => apiPost<Usuario>(`${base}/usuarios/${id}/${acao}/`),
  corrigirNome: (id: string, nome: string) => apiPost<Usuario>(`${base}/usuarios/${id}/nome/`, { nome }),
  trocarEmail: (id: string, email: string) => apiPost<null>(`${base}/usuarios/${id}/trocar-email/`, { email }),
  reenviarVerificacaoDe: (id: string) =>
    apiPost<null>(`${base}/usuarios/${id}/reenviar-verificacao/`),
  excluirCadastro: (id: string) => apiPost<null>(`${base}/usuarios/${id}/excluir-cadastro/`),
  anonimizar: (id: string, pedido: PedidoDeAnonimizacao) =>
    apiPost<Usuario>(`${base}/usuarios/${id}/anonimizar/`, pedido),
  consultarTrocaDeEmail: (token: string) =>
    apiPost<TrocaDeEmail>(`${base}/trocas-de-email/consultar/`, { token }),
  confirmarTrocaDeEmail: (token: string, senha?: string) =>
    apiPost<null>(`${base}/trocas-de-email/confirmar/`, { token, senha }),
  historicoDeUsuario: (id: string) => apiGet<RegistroDoHistorico[]>(`${base}/usuarios/${id}/historico/`),
}
