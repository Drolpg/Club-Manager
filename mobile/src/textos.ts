// Catálogo fechado dos textos do app. Texto novo de tela entra aqui, nunca escrito direto na tela.
import { ErroDaApi } from '@/api/erros'

const ALGO_DEU_ERRADO = 'Algo deu errado. Tente de novo.'
const SEM_SERVIDOR = 'Não foi possível falar com o servidor. Confira a sua conexão.'

// Os mesmos textos do site para os mesmos códigos da API.
const MENSAGENS_POR_CODIGO: Record<string, string> = {
  CREDENCIAIS_INVALIDAS: 'Usuário ou senha inválidos.',
  EMAIL_NAO_VERIFICADO: 'Falta verificar o seu e-mail para entrar.',
  MUITAS_TENTATIVAS: 'Muitas tentativas. Espere alguns minutos e tente de novo.',
  GOOGLE_INVALIDO: 'Não foi possível confirmar a sua conta Google.',
  ACESSO_SO_POR_CONVITE: 'O acesso é só por convite. Peça um ao administrador.',
  VALIDATION_ERROR: 'Confira os campos destacados.',
  NOT_AUTHENTICATED: 'Sua sessão terminou. Entre de novo.',
  NETWORK_ERROR: SEM_SERVIDOR,
  UNEXPECTED_RESPONSE: ALGO_DEU_ERRADO,
  GOOGLE_INDISPONIVEL_NO_APARELHO: 'Não foi possível usar o Google neste aparelho.',
}

export const TEXTOS = {
  algoDeuErrado: ALGO_DEU_ERRADO,
  sessaoTerminou: MENSAGENS_POR_CODIGO.NOT_AUTHENTICATED as string,
  googleIndisponivel: MENSAGENS_POR_CODIGO.GOOGLE_INDISPONIVEL_NO_APARELHO as string,
  faixaSemConexao: 'Sem conexão. Você vê o que já foi carregado; as ações voltam com a conexão.',
  semConexaoTitulo: 'Sem conexão',
  semConexaoTexto: SEM_SERVIDOR,
  tentarDeNovo: 'Tentar de novo',
  canalPedemAcao: 'Pedem sua ação',
  canalInformativos: 'Informativos',
  abaNotificacoes: 'Notificações',
  naoLidas: (quantidade: number) => `Notificações, ${quantidade} não lidas`,
  caixaTitulo: 'Notificações',
  marcarTodasComoLidas: 'Marcar todas como lidas',
  seloNova: 'Nova',
  carregarMais: 'Carregar mais',
  caixaVazia: 'Nenhuma notificação.',
  notificacaoTitulo: 'Notificação',
  itemAindaNaoAbreNoApp: 'Este item ainda não abre no app.',
  voltar: 'Voltar',
  cartaoPermissaoTitulo: 'Ative as notificações',
  cartaoPermissaoTexto: 'Saiba na hora quando algo pede a sua ação.',
  ativar: 'Ativar',
  agoraNao: 'Agora não',
  secaoNotificacoes: 'Notificações',
  pushNoCelular: 'Push no celular',
  pushNoCelularAjuda: 'Vale para todos os seus aparelhos. A notificação continua na caixa.',
  emailInformativos: 'E-mail de avisos informativos',
  emailInformativosAjuda: 'Os avisos que pedem a sua ação sempre chegam por e-mail.',
  notificacoesBloqueadas: 'As notificações estão bloqueadas neste aparelho.',
  permitirNotificacoes: 'Permitir notificações',
  abrirConfiguracoes: 'Abrir configurações',
  pushIndisponivel: 'O push não está disponível nesta versão do app.',
  configuracaoInvalidaTitulo: 'Configuração inválida',
  configuracaoInvalidaTexto: 'Este aplicativo não está configurado para um servidor seguro.',
  carregando: 'Carregando',
  nomePadraoDoClube: 'Club Manager',
  acessoSoPorConvite: 'Acesso só por convite.',
  entrarTitulo: 'Entrar',
  entrarSubtitulo: 'Use seu nome de usuário ou e-mail cadastrado.',
  campoIdentificador: 'Nome de usuário ou e-mail',
  campoSenha: 'Senha',
  botaoEntrar: 'Entrar',
  botaoGoogle: 'Entrar com o Google',
  divisor: 'ou',
  abaInicio: 'Início',
  abaMais: 'Mais',
  saudacao: (nome: string) => `Olá, ${nome}.`,
  secaoConta: 'Conta',
  secaoTema: 'Tema',
  secaoSobre: 'Sobre',
  rotuloNome: 'Nome',
  rotuloNomeDeUsuario: 'Nome de usuário',
  rotuloEmail: 'E-mail',
  temas: { claro: 'Claro', escuro: 'Escuro', neutro: 'Neutro' },
  padraoDoClube: 'padrão do clube',
  versao: (versao: string) => `Versão ${versao}`,
  botaoSair: 'Sair',
  confirmarSaidaTitulo: 'Sair do app?',
  confirmarSaidaTexto: 'Você vai precisar entrar de novo neste aparelho.',
  cancelar: 'Cancelar',
  confirmarSair: 'Sair',
  escudoDoClube: 'Escudo do clube',
  mostrarSenha: 'Mostrar senha',
  ocultarSenha: 'Ocultar senha',
  tenhoUmConvite: 'Tenho um convite ou um link',
  abrirLinkTitulo: 'Abrir um link',
  abrirLinkAjuda: 'Recebeu um convite ou um e-mail do Club Manager? Copie o link e cole aqui.',
  campoLink: 'Link',
  continuar: 'Continuar',
  linkNaoReconhecido: 'Não reconhecemos este link. Cole o link inteiro do convite ou do e-mail.',
  cadastroTitulo: 'Cadastro',
  verificacaoTitulo: 'Verificação',
  novaSenhaTitulo: 'Nova senha',
} as const

// Erro só nos dados do aparelho é defeito do app: o usuário não tem o que corrigir.
function soNoAparelho(erro: ErroDaApi): boolean {
  if (typeof erro.detalhes !== 'object' || erro.detalhes === null) return false
  const campos = Object.keys(erro.detalhes)
  return campos.length > 0 && campos.every((campo) => campo === 'aparelho')
}

export function mensagemDoErro(erro: unknown): string {
  if (!(erro instanceof ErroDaApi)) return ALGO_DEU_ERRADO
  if (erro.codigo === 'VALIDATION_ERROR' && soNoAparelho(erro)) return ALGO_DEU_ERRADO
  return MENSAGENS_POR_CODIGO[erro.codigo] ?? erro.message
}

/** Os motivos por campo de um VALIDATION_ERROR, já como lista de textos. */
export function errosPorCampo(erro: unknown): Record<string, string[]> {
  if (!(erro instanceof ErroDaApi) || erro.codigo !== 'VALIDATION_ERROR') return {}
  if (typeof erro.detalhes !== 'object' || erro.detalhes === null) return {}
  const campos: Record<string, string[]> = {}
  for (const [campo, valor] of Object.entries(erro.detalhes as Record<string, unknown>)) {
    const itens = Array.isArray(valor) ? valor : [valor]
    campos[campo] = itens.map((item) =>
      typeof item === 'object' && item !== null && 'message' in item
        ? String((item as { message: unknown }).message)
        : String(item),
    )
  }
  return campos
}
