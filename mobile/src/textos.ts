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
  CONVITE_INVALIDO: 'Convite inválido ou expirado.',
  NOME_DE_USUARIO_EM_USO: 'Este nome de usuário já está em uso.',
  EMAIL_EM_USO: 'Este e-mail já está em uso.',
  CONTA_JA_EXISTE: 'Já existe uma conta com este e-mail. Entre por ela.',
  // Sem o "Peça outro." da mensagem da API: a tela diz o que fazer.
  LINK_INVALIDO: 'Este link é inválido ou venceu.',
  PERMISSION_DENIED: 'Você não tem permissão para fazer isso.',
  NOT_FOUND: 'Não encontrado.',
  // O texto do site para o código da API, com "diretor" (só aparece no envio de uma solicitação).
  APROVADOR_INVALIDO: 'Escolha outro diretor ativo com cargo como aprovador indicado.',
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
  conferindoConvite: 'Conferindo o convite…',
  conviteInvalido: MENSAGENS_POR_CODIGO.CONVITE_INVALIDO as string,
  conviteInvalidoAjuda: 'Peça outro convite ao administrador do clube.',
  campoTelefone: 'Telefone',
  cadastrar: 'Cadastrar',
  // O mesmo aviso do site, palavra por palavra (RN-003).
  avisoPrivacidadeTitulo: 'Seus dados no Club Manager',
  avisoPrivacidade: [
    'Para você participar da gestão do clube, guardamos seu nome, nome de usuário, e-mail e telefone. Eles ' +
      'são usados para identificar você nas decisões e nos registros financeiros, para o login e para ' +
      'avisos do sistema.',
    'Se você usar o aplicativo no celular, guardamos também o modelo e o sistema do aparelho e quando ' +
      'ele foi usado pela última vez, para você ou o administrador poderem encerrar o acesso de um ' +
      'aparelho perdido.',
    'Se você permitir as notificações do aplicativo, guardamos o endereço de entrega do seu celular ' +
      'enquanto você estiver conectado nele. Os avisos passam pelo serviço de notificações do Google, só ' +
      'com um título e um texto curtos, sem valores nem nomes.',
    'Os outros diretores veem seu nome nas decisões e nos registros. Seu perfil completo só é visto por ' +
      'você e pelo administrador.',
    'As ações feitas no sistema ficam registradas, porque a rastreabilidade é o propósito dele. Se você ' +
      'deixar a diretoria, sua conta é desativada e o histórico é mantido.',
    'Para ver, corrigir ou pedir a anonimização dos seus dados, fale com o administrador do clube.',
  ],
  verifiqueTitulo: 'Verifique seu e-mail',
  enviamosUmLink: (email: string) =>
    `Enviamos um link para ${email}. Abra-o em até 24 horas para concluir o cadastro.`,
  voltarAEntrada: 'Voltar à entrada',
  continuarComGoogle: 'Continuar com o Google',
  contaGoogleConfirmada: 'Conta Google confirmada. Complete os dados abaixo.',
  irParaEntrada: 'Ir para a entrada',
  reenviarLinkDeVerificacao: 'Reenviar o link de verificação',
  reenvioFeito: 'Se a conta aguarda verificação, enviamos outro link para o e-mail dela.',
  colarLinkDeVerificacao: 'Colar o link de verificação',
  reenviarLink: 'Reenviar o link',
  verificando: 'Verificando…',
  emailVerificado: 'E-mail verificado. Seu cadastro está concluído.',
  linkInvalido: MENSAGENS_POR_CODIGO.LINK_INVALIDO as string,
  tenteEntrar: 'Tente entrar: a tela oferece o reenvio do link.',
  esqueciASenha: 'Esqueci a senha',
  recuperarTitulo: 'Recuperar a senha',
  enviarInstrucoes: 'Enviar instruções',
  recuperacaoFeita: 'Se houver uma conta com esse e-mail, enviamos as instruções para redefinir a senha.',
  colarLinkRecebido: 'Colar o link recebido',
  campoNovaSenha: 'Nova senha',
  trocarASenha: 'Trocar a senha',
  senhaTrocada: 'Senha trocada. As sessões abertas foram encerradas.',
  trocarTelefone: 'Trocar telefone',
  salvarTelefone: 'Salvar telefone',
  telefoneAtualizado: 'Telefone atualizado.',
  // Aprovações no app (RF-163).
  abaAprovacoes: 'Aprovações',
  aprovacoesTitulo: 'Aprovações',
  opcaoPendencias: 'Pendências',
  opcaoTodas: 'Todas',
  emAnalise: (quantidade: number) => `${quantidade} em análise`,
  aguardandoDesde: (data: string) => `Aguardando desde ${data}`,
  nadaParaDecidir: 'Nada para decidir agora.',
  filtros: 'Filtros',
  filtrosAtivos: (quantidade: number) => `Filtros (${quantidade})`,
  filtroTipo: 'Tipo',
  filtroTodosOsTipos: 'Todos',
  filtroSituacao: 'Situação',
  filtroTodasAsSituacoes: 'Todas',
  soAsMinhas: 'Só as minhas',
  limparFiltros: 'Limpar filtros',
  atualizadaEm: (data: string) => `Atualizada em ${data}`,
  nenhumaSolicitacao: 'Nenhuma solicitação encontrada.',
  situacoesDaSolicitacao: {
    EM_ANALISE: 'Em análise',
    RETIRADA: 'Retirada',
    CONTESTADA: 'Contestada',
    RECUSADA: 'Recusada',
    APROVADA: 'Aprovada',
    EM_EXECUCAO: 'Em execução',
    ENCERRADA: 'Encerrada',
    CANCELADA: 'Cancelada',
  } as Record<string, string>,
  seloDeSituacao: (situacao: string) => `Situação: ${situacao}`,
  solicitacaoTitulo: 'Solicitação',
  rotuloSituacao: 'Situação',
  solicitante: (nome: string) => `Solicitante: ${nome}`,
  aprovadorIndicado: (nome: string) => `Aprovador indicado: ${nome}`,
  visaoDoCaixa: 'Visão do caixa',
  entradasValidadas: 'Entradas validadas',
  saidasLiquidadas: 'Saídas liquidadas',
  comprometido: 'Comprometido',
  acoesTitulo: 'Ações',
  versoesTitulo: 'Versões',
  versaoDaSolicitacao: (numero: number, resumo: string) => `Versão ${numero}: ${resumo}`,
  rotuloValor: 'Valor',
  rotuloAutor: 'Autor',
  rotuloCriadaEm: 'Criada em',
  rotuloJustificativa: 'Justificativa',
  rotuloConteudo: 'Conteúdo',
  historicoTitulo: 'Histórico',
  sistema: 'Sistema',
  rotuloDescricao: 'Descrição',
  rotuloCategoria: 'Categoria',
  rotuloSetor: 'Setor',
  rotuloItens: 'Itens',
  rotuloTotal: 'Total',
  abrirCotacao: 'Abrir cotação',
  abrirCotacaoComNome: (nome: string) => `Abrir cotação (${nome})`,
  decisaoPor: (decisao: string, nome: string, data: string) => `${decisao} por ${nome} em ${data}`,
  aprovacaoPropria: ' (aprovação própria)',
  motivoDaDecisao: (texto: string) => `Motivo: ${texto}`,
  mensagemDaDecisao: (texto: string) => `Mensagem: ${texto}`,
  tetoSugerido: (valor: string) => `Teto sugerido: ${valor}`,
  semDecisao: 'Sem decisão ainda.',
  decisoesDaSolicitacao: {
    APROVAR: 'Aprovada',
    CONTESTAR: 'Contestada',
    RECUSAR: 'Recusada',
  } as Record<string, string>,
  acoesDoHistorico: {
    SOLICITACAO_ENVIADA: 'Enviada',
    APROVADOR_INDICADO: 'Aprovador indicado',
    SOLICITACAO_RETIRADA: 'Retirada',
    SOLICITACAO_REENVIADA: 'Reenviada',
    SOLICITACAO_REABERTA: 'Reaberta',
    SOLICITACAO_EDITADA: 'Editada',
    SOLICITACAO_CANCELADA: 'Cancelada',
    SOLICITACAO_APROVADA: 'Aprovada',
    SOLICITACAO_CONTESTADA: 'Contestada',
    SOLICITACAO_RECUSADA: 'Recusada',
    SOLICITACAO_EM_EXECUCAO: 'Em execução',
    SOLICITACAO_ENCERRADA: 'Encerrada',
  } as Record<string, string>,
  acoesDaSolicitacao: {
    aprovar: 'Aprovar',
    contestar: 'Contestar',
    recusar: 'Recusar',
    retirar: 'Retirar',
    reabrir: 'Reabrir',
    cancelar: 'Cancelar',
  } as Record<string, string>,
  campoMotivo: 'Motivo',
  escolhaUmMotivo: 'Escolha um motivo',
  campoMensagemAoSolicitante: 'Mensagem ao solicitante',
  campoTetoSugerido: 'Teto sugerido (opcional)',
  campoTextoOpcional: 'Texto (opcional)',
  campoJustificativa: 'Justificativa',
  campoMotivoDoCancelamento: 'Motivo do cancelamento',
  avisoRetirar: 'A solicitação sai da fila e volta à análise quando você a reenviar.',
  confirmar: 'Confirmar',
  fechar: 'Fechar',
  solicitacaoAtualizada: 'Pronto: a solicitação foi atualizada.',
  reenviarOuEditarNoSite: 'Para reenviar ou editar esta solicitação, use o site.',
  abrindoArquivo: 'Abrindo o arquivo…',
  semVisualizador: 'Nenhum app deste aparelho abre este arquivo.',
  naoAbriuArquivo: 'Não foi possível abrir o arquivo.',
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
