// Catálogo fechado dos textos do app. Texto novo de tela entra aqui, nunca escrito direto na tela.
import { ErroDaApi } from '@/api/erros'
import { ErroDeConfirmacaoForte } from '@/seguranca/confirmacaoForte'
import { TEXTOS_DA_PROTECAO } from '@/seguranca/textos'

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
  ENVIO_SEM_RESPOSTA:
    'O servidor não respondeu. Pode tentar de novo: se o envio já tiver sido gravado, ele não se repete.',
  ESCRITA_SEM_RESPOSTA:
    'O servidor não respondeu, e o que você enviou pode ter sido gravado. Atualize a tela e confira antes ' +
    'de tentar de novo.',
  ARQUIVO_SUMIU: 'O arquivo escolhido não está mais no aparelho. Escolha o arquivo de novo.',
  UNEXPECTED_RESPONSE: ALGO_DEU_ERRADO,
  INDISPONIVEL: 'O sistema está indisponível no momento. Tente de novo em alguns minutos.',
  PAGAMENTO_DESATUALIZADO:
    'O pagamento que você conferiu foi trocado por outro. Confira o atual antes de decidir.',
  QUESTIONAMENTO_DESATUALIZADO:
    'O questionamento que você leu já foi decidido, e há outro no lugar. Leia o atual antes de decidir.',
  PRESTACAO_DESATUALIZADA:
    'A prestação que você conferiu foi trocada por outra. Confira a atual antes de decidir.',
  QUEM_PRESTOU_NAO_LIQUIDA: 'Quem prestou as contas não pode conferi-las nem liquidar a saída.',
  GOOGLE_INDISPONIVEL_NO_APARELHO: 'Não foi possível usar o Google neste aparelho.',
  CONVITE_INVALIDO: 'Convite inválido ou expirado.',
  NOME_DE_USUARIO_EM_USO: 'Este nome de usuário já está em uso.',
  EMAIL_EM_USO: 'Este e-mail já está em uso.',
  CONTA_JA_EXISTE: 'Já existe um usuário com este e-mail. Entre com ele.',
  // Sem o "Peça outro." da mensagem da API: a tela diz o que fazer.
  LINK_INVALIDO: 'Este link é inválido ou venceu.',
  PERMISSION_DENIED: 'Você não tem permissão para fazer isso.',
  // Usuários: os mesmos textos do site.
  NAO_PODE_ALTERAR_A_SI_MESMO: 'Esta ação precisa ser feita por outro admin.',
  JA_ESTA_ATIVO: 'Este item já está ativo.',
  NOT_FOUND: 'Não encontrado. Volte e abra o item pela lista, ou confira o link.',
  // O texto do site para o código da API, com "diretor" (só aparece no envio de uma solicitação).
  APROVADOR_INVALIDO: 'Escolha outro diretor ativo com cargo como aprovador indicado.',
  SO_O_DEVEDOR: 'Só o devedor da cobrança pode executar esta ação.',
  DEVEDOR_NAO_VALIDA: 'O devedor não pode validar nem rejeitar o próprio pagamento.',
  DEVEDOR_NAO_DECIDE: 'O devedor não pode decidir a própria cobrança.',
  VALOR_INVALIDO: 'O valor precisa ser maior que zero.',
  VENCIMENTO_NO_PASSADO: 'A data de vencimento não pode estar no passado.',
  PARCELAS_INVALIDAS: 'Informe ao menos uma parcela válida.',
  DEVEDOR_INATIVO: 'O diretor devedor está inativo.',
  RECEBEDOR_INVALIDO: 'Escolha um recebedor ativo que não seja o próprio devedor.',
  CATEGORIA_INATIVA: 'Esta categoria está inativa.',
  CHAVE_PIX_INATIVA: 'Esta chave Pix está inativa.',
  // Serve à ativa e à desativada: a API usa o mesmo código para as duas.
  CHAVE_PIX_JA_CADASTRADA:
    'Esta chave Pix já está cadastrada. Veja na lista: se estiver ativa, marque-a como padrão para usá-la; ' +
    'se estiver inativa, reative-a.',
  CHAVE_PIX_PADRAO_NAO_CONFIGURADA:
    'Falta marcar a chave Pix padrão do clube, em “Mais”, “Chaves Pix”. Se essa opção não aparece para ' +
    'você, peça ao administrador do clube.',
  NAO_ACEITA_PAGAMENTO: 'Esta cobrança não aceita pagamento nesta situação.',
  NAO_ESTA_EM_VALIDACAO: 'Este item não está aguardando validação.',
  NAO_ACEITA_QUESTIONAMENTO: 'Esta cobrança não aceita questionamento agora.',
  QUESTIONAMENTO_JA_ABERTO: 'Já existe um questionamento aberto para esta cobrança.',
  SEM_QUESTIONAMENTO_ABERTO: 'Não há questionamento aberto nesta cobrança.',
  NAO_PODE_ISENTAR: 'Não é possível isentar esta cobrança agora.',
  SEM_CONVOCACAO_ABERTA: 'Não há convocação aberta para esta cobrança.',
  NAO_ESTA_ATRASADA: 'Esta ação só vale para cobranças atrasadas.',
  NAO_ESTA_PAGA: 'O recibo só fica disponível após a validação do pagamento.',
  NAO_PODE_ESTORNAR: 'Este registro não pode ser estornado nesta situação.',
  JUSTIFICATIVA_OBRIGATORIA: 'Informe a justificativa para concluir esta ação.',
  REGISTRADOR_NAO_VALIDA: 'Quem registrou a entrada não pode validá-la nem rejeitá-la.',
  SUSPENSAO_JA_ENCERRADA: 'Esta suspensão já foi encerrada.',
  JA_ESTA_INATIVO: 'Este item já está inativo.',
  // A API hoje responde VALIDATION_ERROR no campo; o código fica por paridade com o site.
  EVIDENCIA_OBRIGATORIA: 'Anexe o comprovante ou descreva a justificativa.',
  // Saídas: os mesmos textos do site. NAO_AGUARDA_ENVIO, NAO_AGUARDA_PRESTACAO e NAO_ACEITA_DEVOLUCAO não têm
  // texto no site; o app mostra a mensagem da API, como ele.
  SO_O_SOLICITANTE: 'Só quem solicitou o gasto pode executar esta ação.',
  SOLICITANTE_NAO_LIQUIDA: 'Quem pediu o gasto não pode conferir nem liquidar a própria saída.',
  VALOR_ACIMA_DO_APROVADO: 'O valor informado ultrapassa o valor aprovado.',
  NAO_ESTA_EM_CONFERENCIA: 'A saída precisa estar em conferência para esta ação.',
  DEVOLUCAO_ACIMA_DO_ENVIADO: 'A devolução não pode ultrapassar o total enviado.',
  DEVOLUCAO_PENDENTE: 'Aguarde a validação da devolução pendente antes de liquidar.',
  DIFERENCA_NAO_ACERTADA: 'Informe justificativa ou resolva a diferença antes de liquidar.',
  // Formulário do gasto: os textos do site. APROVADOR_NAO_INDICADO, NAO_ESTA_CONTESTADA_NEM_RETIRADA e
  // NAO_PODE_EDITAR não têm texto no site; o app mostra a mensagem da API.
  COMPLEMENTO_JA_EM_ANDAMENTO:
    'Já existe um complemento em andamento, ou aprovado à espera de envio, nesta saída.',
  NAO_HA_EXCESSO_PARA_COMPLEMENTO: 'Só é possível pedir complemento quando o gasto supera o enviado.',
  // Documentos: os textos do site. DATA_FUTURA fica de fora: eventos e atas usam o mesmo código com textos
  // diferentes, então o app mostra a mensagem da API.
  DOCUMENTO_ARQUIVADO: 'O documento está arquivado.',
  DOCUMENTO_JA_ARQUIVADO: 'O documento já está arquivado.',
  DOCUMENTO_NAO_ESTA_ARQUIVADO: 'O documento não está arquivado.',
  // Feed e comunicados: os mesmos textos do site (RF-167).
  COMUNICADO_NAO_PUBLICADO: 'O comunicado não está publicado.',
  COMUNICADO_JA_PUBLICADO: 'O comunicado já está publicado.',
  COMUNICADO_JA_DESPUBLICADO: 'O comunicado já está despublicado.',
  JA_ESTA_FIXADO: 'O comunicado já está fixado.',
  NAO_ESTA_FIXADO: 'O comunicado não está fixado.',
  SEM_REACAO: 'Você não tem uma reação neste comunicado.',
  COMENTARIO_JA_OCULTO: 'O comentário já está oculto.',
  COMENTARIO_NAO_ESTA_OCULTO: 'O comentário não está oculto.',
  // Relatórios: os mesmos textos do site.
  PEDIDOS_EM_ANDAMENTO:
    'Você já tem três relatórios na fila ou sendo gerados. Espere um terminar para pedir outro.',
  RELATORIO_NAO_DISPONIVEL: 'O arquivo deste relatório não está disponível. Peça de novo.',
  // Cargos e setores: os mesmos textos do site.
  NOME_EM_USO: 'Já existe um item com este nome.',
  CONCESSAO_JA_REVOGADA: 'Esta concessão já foi revogada.',
  ACESSO_TOTAL_SO_PARA_USUARIO: 'O acesso total só pode ser concedido a uma pessoa.',
  CARGO_INATIVO: 'Este cargo está inativo. Reative-o ou escolha outro.',
  SETOR_INATIVO: 'Há um setor inativo na lista. Reative-o ou escolha outro.',
  USUARIO_NAO_ESTA_ATIVO: 'Só usuário ativo pode ser classificado.',
}

// Desativar um cargo ou setor que usuários ativos têm: a API informa a quantidade em `details.usuarios`.
const ITEM_EM_USO: Record<string, string> = { CARGO_EM_USO: 'cargo', SETOR_EM_USO: 'setor' }

function mensagemDeItemEmUso(erro: ErroDaApi): string | null {
  const item = ITEM_EM_USO[erro.codigo]
  const quantidade = (erro.detalhes as { usuarios?: unknown } | null)?.usuarios
  if (!item || typeof quantidade !== 'number') return null
  const quem = quantidade === 1 ? '1 usuário ativo tem' : `${quantidade} usuários ativos têm`
  return `${quem} este ${item}. Reclassifique-os antes de desativar.`
}

const nomeDoFundo = (base: string) => (base === 'claro' ? 'Claro' : base === 'escuro' ? 'Escuro' : base)

export const TEXTOS = {
  protecao: TEXTOS_DA_PROTECAO,
  algoDeuErrado: ALGO_DEU_ERRADO,
  sessaoTerminou: MENSAGENS_POR_CODIGO.NOT_AUTHENTICATED as string,
  googleIndisponivel: MENSAGENS_POR_CODIGO.GOOGLE_INDISPONIVEL_NO_APARELHO as string,
  faixaSemConexao: 'Sem conexão. Você vê o que já foi carregado; as ações voltam com a conexão.',
  semConexaoTitulo: 'Sem conexão',
  semConexaoTexto: SEM_SERVIDOR,
  tentarDeNovo: 'Tentar de novo',
  canalPedemAcao: 'Pedem sua ação',
  canalInformativos: 'Informativos',
  abaNotificacoes: 'Avisos',
  naoLidas: (quantidade: number) => `Avisos, ${quantidade} não lidos`,
  caixaTitulo: 'Avisos',
  marcarTodasComoLidas: 'Marcar todas como lidas',
  seloNova: 'Nova',
  carregarMais: 'Carregar mais',
  mostrarMais: (faltam: number) => `Mostrar mais (faltam ${faltam})`,
  caixaVazia: 'Nenhuma notificação.',
  soNaoLidas: 'Só não lidas',
  nenhumaNaoLida: 'Nenhuma notificação não lida.',
  notificacaoTitulo: 'Notificação',
  verMeuAcesso: 'Ver meu acesso',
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
  // Os estilos que o clube cria ao lado dos três temas (RF-187 a RF-193).
  estilos: {
    titulo: 'Estilos do clube',
    opcao: (base: string) => `Estilo do clube, fundo ${base}`,
    desativadoTitulo: 'Estilo desativado',
    desativado: (tema: string) =>
      `O estilo que você usava foi desativado. Agora vale o tema ${tema}.`,
    explicacao: 'Até dois estilos com outra cor, para cada pessoa escolher ao lado dos três temas.',
    abrir: 'Abrir estilos do clube',
    naoMudamAoRestaurar: 'Os estilos do clube não mudam.',
    emUso: (quantos: number, maximo: number) =>
      `${quantos} de ${maximo} em uso. Claro, Escuro e Neutro continuam.`,
    limite: 'Já há dois estilos em uso. Desative um para criar ou reativar outro.',
    nenhum: 'Nenhum estilo criado ainda.',
    novo: 'Novo estilo',
    editarTitulo: 'Editar estilo',
    nome: 'Nome',
    dicaDoNome:
      'Até 24 letras. Este nome pode ser visto por quem não é do clube. Não use nome de pessoa.',
    fundo: 'Fundo',
    fundoDoItem: (base: string) => `Fundo ${base}`,
    cor: 'Cor principal',
    dicaDaCor: 'No formato #RRGGBB, por exemplo #6D28D9.',
    corAjustada: 'Para dar leitura, os textos usam um tom ajustado desta cor.',
    parecida: {
      ERRO: 'Esta cor é parecida com a de "atrasado". Você pode usar, mas ela pode confundir.',
      AVISO: 'Esta cor é parecida com a de "a vencer". Você pode usar, mas ela pode confundir.',
      OK: 'Esta cor é parecida com a de "pago". Você pode usar, mas ela pode confundir.',
    } as Record<string, string>,
    previa: 'Prévia do Início, com dados de exemplo',
    previaNaoGrava: 'Nada é gravado até você salvar.',
    previaSemCor: 'Digite a cor inteira, no formato #RRGGBB, para ver a prévia.',
    previaAtualizando: 'Atualizando a prévia…',
    previaSemRede: 'A prévia se atualiza quando a conexão voltar.',
    // Valores inventados e fixos: a prévia não lê nada do clube.
    exemplo: {
      saudacao: 'Olá, Tesouraria.',
      saldo: 'R$ 43.771,50',
      entradas: 'Entradas',
      valorDasEntradas: 'R$ 1.475,50',
      saidas: 'Saídas',
      valorDasSaidas: 'R$ 250,00',
      cobrancas: [
        { titulo: 'Uniforme', valor: 'R$ 80,00', situacao: 'Atrasado', tom: 'erro' },
        { titulo: 'Mensalidade', valor: 'R$ 50,00', situacao: 'A vencer', tom: 'aviso' },
        { titulo: 'Campo', valor: 'R$ 40,00', situacao: 'Pago', tom: 'ok' },
      ] as const,
    },
    salvar: 'Salvar estilo',
    salvo: 'Estilo salvo. Quem quiser usá-lo escolhe em “Mais”, “Tema”.',
    salvarAlteracao: 'Salvar alteração',
    editar: 'Editar',
    desativar: 'Desativar',
    confirmarDesativar: (nome: string, tema: string) =>
      `Desativar "${nome}"? Quem usa este estilo volta para o tema ${tema}. Você pode reativar depois.`,
    desativadoNaLista: 'Estilo desativado. Ele continua na lista.',
    reativar: 'Reativar',
    reativado: 'Estilo reativado. Ele voltou para “Mais”, “Tema”.',
    ativo: 'Ativo',
    inativo: 'Desativado',
    mudanca: (campo: 'nome' | 'base' | 'cor', antes: string, depois: string) =>
      campo === 'base'
        ? `Fundo: de ${nomeDoFundo(antes)} para ${nomeDoFundo(depois)}`
        : `${campo === 'nome' ? 'Nome' : 'Cor'}: de ${antes} para ${depois}`,
  },
  versao: (versao: string) => `Versão ${versao}`,
  versaoNova: {
    titulo: 'Há uma versão nova do aplicativo',
    texto: (versao: string) =>
      `A versão ${versao} está no site. O navegador vai abrir, e talvez seja preciso entrar.`,
    emMais: (instalada: string, nova: string) => `Versão ${instalada}. Há uma versão nova: ${nova}.`,
    ver: 'Ver a versão nova',
    depois: 'Depois',
    navegadorNaoAbriu:
      'Não foi possível abrir o navegador. Entre no site do clube pelo navegador do celular e abra “Aplicativo”.',
  },
  privacidadeNoSite: {
    ver: 'Ver a privacidade no site',
    navegadorNaoAbriu:
      'Não foi possível abrir o navegador. No site do clube, “Privacidade” fica na tela de entrar.',
  },
  botaoSair: 'Sair',
  confirmarSaidaTitulo: 'Sair do app?',
  confirmarSaidaTexto: 'Você vai precisar entrar de novo neste aparelho.',
  cancelar: 'Cancelar',
  confirmarSair: 'Sair',
  descartarTitulo: 'Descartar o que você preencheu?',
  descartarTexto: 'O que está nesta tela ainda não foi enviado e vai se perder.',
  continuarPreenchendo: 'Continuar preenchendo',
  descartar: 'Descartar',
  pedidoNaoEnviado: 'O pedido não foi enviado',
  saiuAntesDeEnviar:
    'Você saiu enquanto a cotação ainda era enviada, e o pedido foi cancelado. Se ainda quiser, preencha ' +
    'de novo.',
  entendi: 'Entendi',
  escudoDoClube: 'Escudo do clube',
  mostrarSenha: 'Mostrar senha',
  ocultarSenha: 'Ocultar senha',
  tenhoUmConvite: 'Tenho um convite ou um link',
  abrirLinkTitulo: 'Abrir um link',
  abrirLinkAjuda: 'Recebeu um convite ou um e-mail do Club Manager? Copie o link e cole aqui.',
  campoLink: 'Link',
  continuar: 'Continuar',
  linkNaoReconhecido: 'Não reconhecemos este link. Cole o link inteiro do convite ou do e-mail.',
  linkForaDaConta: 'Este link é para usar fora da sua conta. Saia do app para continuar.',
  navegadorNaoAbriu: 'Não foi possível abrir o navegador. Abra este link pelo e-mail ou em um computador.',
  cadastroTitulo: 'Cadastro',
  verificacaoTitulo: 'Verificação',
  novaSenhaTitulo: 'Nova senha',
  conferindoConvite: 'Conferindo o convite…',
  conviteInvalido: MENSAGENS_POR_CODIGO.CONVITE_INVALIDO as string,
  conviteInvalidoAjuda: 'Peça outro convite ao administrador do clube.',
  campoTelefone: 'Telefone',
  dicaDoTelefone: 'Opcional. Com DDD, de 8 a 15 dígitos.',
  telefoneNaoInformado: 'Não informado',
  // Os limites são da API, que confere tudo de novo no envio.
  dicaDoNomeDeUsuario:
    'De 3 a 30 caracteres, sem espaço nem acento. Vale letra, número, ponto, hífen e sublinhado.',
  dicaDaSenhaNova: 'Pelo menos 10 caracteres. Não use só números nem uma senha muito comum.',
  cadastrar: 'Cadastrar',
  // O mesmo aviso do site, palavra por palavra (RN-003).
  avisoPrivacidadeTitulo: 'Seus dados no Club Manager',
  avisoPrivacidade: [
    'Para você participar da gestão do clube, guardamos seu nome, nome de usuário e e-mail. Eles são ' +
      'usados para identificar você nas decisões e nos registros financeiros, para o login e para avisos ' +
      'do sistema. O telefone é opcional, serve para contato, e nas telas só você e o administrador o ' +
      'veem. Os avisos por e-mail podem levar nomes, valores e textos dos registros.',
    'Se você usar o aplicativo no celular, guardamos também o modelo e o sistema do aparelho e quando ' +
      'ele foi usado pela última vez, para você ou o administrador poderem encerrar o acesso de um ' +
      'aparelho perdido.',
    'Se você permitir as notificações do aplicativo, guardamos o endereço de entrega do seu celular ' +
      'enquanto você estiver conectado nele. Os avisos passam pelo serviço de notificações do Google, só ' +
      'com um título e um texto curtos, sem valores nem nomes.',
    'Os outros diretores veem seu nome nas decisões e nos registros. Quem tem cargo no clube e o ' +
      'administrador veem também as cobranças e as dívidas de todos, inclusive as suas: valor, ' +
      'vencimento, atraso, questionamentos e justificativas.',
    'O comprovante de uma cobrança sua é visto por você, por quem valida pagamentos e pelo ' +
      'administrador. O de um gasto é visto pelo administrador e por todos que têm cargo. Seu perfil ' +
      'completo só é visto por você e pelo administrador.',
    'As ações feitas no sistema ficam registradas, porque a rastreabilidade é o propósito dele. Se ' +
      'você deixar a diretoria, sua conta é desativada e o histórico é mantido.',
    'Depois que a conta for desativada, e sem nada seu em andamento, você pode pedir ao ' +
      'administrador que ela seja anonimizada. Saem do cadastro o seu nome, o nome de usuário, o ' +
      'e-mail, o telefone e o modelo dos aparelhos. Os registros financeiros e as decisões continuam, ' +
      'sem o seu nome. O que alguém escreveu ou anexou, como um comprovante, fica como está e ainda ' +
      'pode citar você. As cópias de segurança já feitas guardam os dados até vencerem.',
    'Para ver seus dados, pedir uma correção ou pedir a anonimização, fale com o administrador do ' +
      'clube.',
  ],
  verifiqueTitulo: 'Verifique seu e-mail',
  enviamosUmLink: (email: string) =>
    `Enviamos um link para ${email}. Abra-o em até 24 horas para concluir o cadastro.`,
  voltarAEntrada: 'Voltar à entrada',
  continuarComGoogle: 'Continuar com o Google',
  contaGoogleConfirmada: 'Conta Google confirmada. Complete os dados abaixo.',
  irParaEntrada: 'Ir para a entrada',
  reenviarLinkDeVerificacao: 'Reenviar o link de verificação',
  reenvioFeito:
    'Se este usuário ainda precisa verificar o e-mail, enviamos outro link para o endereço cadastrado.',
  colarLinkDeVerificacao: 'Colar o link de verificação',
  reenviarLink: 'Reenviar o link',
  verificando: 'Verificando…',
  emailVerificado: 'E-mail verificado. Seu cadastro está concluído.',
  linkInvalido: MENSAGENS_POR_CODIGO.LINK_INVALIDO as string,
  tenteEntrar: 'Tente entrar: a tela oferece o reenvio do link.',
  esqueciASenha: 'Esqueci a senha',
  recuperarTitulo: 'Recuperar a senha',
  enviarInstrucoes: 'Enviar instruções',
  recuperacaoFeita: 'Se houver um usuário com esse e-mail, enviamos as instruções para redefinir a senha.',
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
  setorDoPedido: (setor: string) => `Setor: ${setor}`,
  aguardandoDesde: (data: string) => `Aguardando desde ${data}`,
  haDias: (dias: number) => (dias === 0 ? 'hoje' : dias === 1 ? 'há 1 dia' : `há ${dias} dias`),
  opcaoComContagem: (opcao: string, quantidade: number) => `${opcao} · ${quantidade}`,
  analisar: 'Analisar',
  listaSemRede: 'A lista aparece quando a conexão voltar.',
  solicitacaoSemRede: 'A solicitação aparece quando a conexão voltar.',
  linkDeVolta: (destino: string) => `‹ ${destino}`,
  voltarPara: (destino: string) => `Voltar para ${destino}`,
  pedidoPor: (tipo: string, nome: string, dia: string) => `${tipo} · pedido por ${nome}, ${dia}`,
  quemEQuando: (quem: string, quando: string) => `${quem} · ${quando}`,
  versoesAnteriores: 'Versões anteriores',
  versaoDeQuem: (numero: number, quem: string, quando: string) => `Versão ${numero} · ${quem} · ${quando}`,
  anexo: 'Anexo',
  cotacao: 'Cotação',
  abrir: 'Abrir',
  nadaParaDecidir: 'Nada para decidir agora.',
  filtros: 'Filtros',
  filtrosAtivos: (quantidade: number) => `Filtros (${quantidade})`,
  filtroTipo: 'Tipo',
  filtroTodosOsTipos: 'Todos',
  filtroSituacao: 'Situação',
  filtroTodasAsSituacoes: 'Todas',
  soAsMinhas: 'Só as minhas',
  limparFiltros: 'Limpar filtros',
  limparBusca: 'Limpar busca',
  buscaLimpa: 'Busca limpa. Lista atualizada.',
  nadaEncontradoPara: (busca: string) => `Nada encontrado para “${busca}”.`,
  // O que fazer com uma lista vazia. Com duas opções, a primeira é de quem pode criar.
  orientacoes: {
    limpeOsFiltros: 'Para ver tudo, abra “Filtros” e toque em “Limpar filtros”.',
    outraBusca: 'Tente outra palavra, ou limpe a busca e os filtros.',
    outroTitulo: 'Tente outro título, ou limpe a busca.',
    pendencias: 'O que esperar a sua decisão aparece aqui. As outras solicitações estão em “Todas”.',
    solicitacoes: 'Envie uma solicitação de gasto ou de evento, e ela aparece aqui.',
    minhasCobrancas: 'Você não precisa fazer nada: uma cobrança para você aparece aqui.',
    criarCobranca: 'Toque em “Nova cobrança” para criar a primeira.',
    cobrancas: 'As cobranças aparecem aqui quando alguém as criar.',
    registrarEntrada: 'Toque em “Nova entrada” para registrar a primeira.',
    entradas: 'As entradas aparecem aqui quando alguém as registrar.',
    pedirGasto: 'Toque em “Pedir gasto”: depois de aprovado, ele vira uma saída.',
    saidas: 'Um gasto vira uma saída, e aparece aqui, depois de aprovado.',
    outraFila: 'Nada nesta fila agora. Toque em “Todas” para ver as outras saídas.',
    lancamentos: 'As cobranças, entradas, saídas e estornos aparecem aqui.',
    verInativas: 'Para ver também as inativas, abra “Filtros” e escolha “Todas”.',
    criarRecorrencia: 'Toque em “Nova recorrência” para criar a primeira.',
    recorrencias: 'As recorrências aparecem aqui quando alguém as criar.',
    verEncerradas: 'Para ver também as encerradas, abra “Filtros” e escolha “Todas”.',
    criarSuspensao: 'Toque em “Nova suspensão” para criar a primeira.',
    suspensoes: 'As suspensões aparecem aqui quando alguém as criar.',
    estornos: 'Um estorno feito numa cobrança, entrada ou saída aparece aqui.',
    outrosEstornos: 'Escolha “Todos” para ver os outros estornos.',
    outroMes: 'Veja outro mês, ou “Todos os eventos”, que mostra também os que ainda não foram publicados.',
    proporEvento: 'Toque em “Propor evento” para propor o primeiro.',
    eventos: 'Os eventos aparecem aqui quando alguém os propuser.',
    enviarDocumento: 'Toque em “Enviar documento” para guardar o primeiro.',
    documentos: 'Os documentos e as atas aparecem aqui quando alguém os enviar.',
    publicarComunicado: 'Toque em “Publicar comunicado” para publicar o primeiro.',
    feed: 'Os comunicados aparecem aqui quando alguém os publicar.',
    despublicados: 'Um comunicado tirado do feed aparece aqui, e daqui pode voltar.',
    avisos: 'Quando algo do clube envolver você, o aviso aparece aqui.',
    avisosJaLidos: 'Desligue “Só não lidas” para ver as que você já leu.',
    gerarConvite: 'Toque em “Gerar convite” para chamar alguém.',
  },
  resultadosDaBusca: (quantos: number, temMais: boolean, busca: string) =>
    `${temMais ? 'Mais de ' : ''}${quantos} ${quantos === 1 ? 'resultado' : 'resultados'} para “${busca}”.`,
  buscarPorResumo: 'Buscar por resumo',
  buscarPorDescricao: 'Buscar por descrição',
  buscarNosLancamentos: 'Buscar por descrição, pessoa, setor ou origem',
  buscarPorOrigem: 'Buscar por origem',
  buscarPorTituloOuLocal: 'Buscar por título ou local',
  buscarPorTituloOuTexto: 'Buscar por título ou texto',
  buscarUsuario: 'Buscar por nome, usuário ou e-mail',
  verResultados: 'Ver resultados',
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
  pedidoMudou: 'Este pedido mudou depois que você o abriu. Confira a versão atual antes de decidir.',
  jaConferiAVersao: 'Já conferi a versão atual',
  acaoNaoValeMais:
    'Este pedido mudou depois que você o abriu, e esta ação não vale mais. Veja a situação atual.',
  emNomeDe: (nome: string) => `Você faz isto em nome de ${nome}, que pediu o gasto.`,
  dicaDoGastoZero: 'Se o gasto não aconteceu, informe zero.',
  dicaDoMotivoDoGastoZero: 'Conte por que o gasto não aconteceu.',
  editarCancelaOEnvio:
    'O pedido volta para aprovação, e o envio do recurso é cancelado até lá.',
  acaoDoItemNaoValeMais:
    'Este item mudou depois que você o abriu, e esta ação não vale mais. Veja a situação atual.',
  solicitacaoAtualizada: 'Pronto: a solicitação foi atualizada.',
  proximaPendencia: 'Próxima pendência',
  voltarAsPendencias: 'Voltar às pendências',
  reenviarOuEditarNoSite: 'Para reenviar ou editar esta solicitação, use o site.',
  abrindoArquivo: 'Abrindo o arquivo…',
  semVisualizador: 'Nenhum app deste aparelho abre este arquivo.',
  naoAbriuArquivo: 'Não foi possível abrir o arquivo.',
  // Financeiro — cobranças e pagamentos no app (RF-164, RF-170).
  abaFinanceiro: 'Financeiro',
  financeiroTitulo: 'Financeiro',
  opcaoMinhasCobrancas: 'Minhas',
  opcaoCobrancas: 'Gestão',
  filtroCategoria: 'Categoria',
  filtroTodasAsCategorias: 'Todas',
  filtroDe: 'De',
  filtroAte: 'Até',
  soInadimplentes: 'Só inadimplentes',
  venceEm: (data: string) => `Vence em ${data}`,
  venceuEm: (data: string) => `Venceu em ${data}`,
  venceDia: (dia: string) => `vence ${dia}`,
  venceuDia: (dia: string) => `venceu ${dia}`,
  enviadoDia: (dia: string) => `enviado ${dia}`,
  enviadoEm: (data: string) => `Enviado em ${data}`,
  pagoEm: (data: string) => `Pago em ${data}`,
  proximaCobranca: (dia: string) => `Próxima cobrança · vence ${dia}`,
  pagarComPix: 'Pagar com Pix',
  nenhumaCobranca: 'Nenhuma cobrança encontrada.',
  novaCobranca: 'Nova cobrança',
  cobrancaEmLote: 'Cobrança em lote',
  cobrancaTitulo: 'Cobrança',
  devedor: (nome: string) => `Devedor: ${nome}`,
  rotuloVencimento: 'Vencimento',
  secaoPix: 'Pix',
  chavePixResumo: (chave: string, nome: string, cidade: string) => `Chave ${chave} — ${nome} (${cidade})`,
  rotuloQrCodePix: 'QR Code Pix',
  pixCopiaECola: 'Pix copia e cola',
  copiarCodigoPix: 'Copiar código Pix',
  codigoPixCopiado: 'Código Pix copiado.',
  registreDepoisDoPix:
    'Depois de pagar, registre o pagamento com o comprovante. Sem o registro, a cobrança continua ' +
    'sem pagamento.',
  baixarRecibo: 'Baixar recibo (PDF)',
  secaoPagamentos: 'Pagamentos',
  formaComprovante: 'Comprovante',
  formaEmMao: 'Em mão',
  resumoPagamento: (forma: string, data: string, situacao: string) => `${forma} em ${data} — ${situacao}`,
  recebedorDoPagamento: (nome: string) => ` (Recebedor: ${nome})`,
  abrirComprovante: 'Abrir comprovante',
  secaoQuestionamentos: 'Questionamentos',
  secaoConvocacao: 'Convocação de inadimplência',
  convocadoEm: (data: string) => `Convocado em ${data}`,
  justificativaTexto: (texto: string) => `Justificativa: ${texto}`,
  secaoRenegociacao: 'Renegociação',
  valorAcordado: (valor: string, quantidade: number) =>
    `Valor acordado: ${valor} em ${quantidade} ${quantidade === 1 ? 'parcela' : 'parcelas'}`,
  secaoIsencao: 'Isenção',
  secaoCancelamento: 'Cancelamento',
  secaoPerdao: 'Perdão',
  secaoEstorno: 'Estorno',
  decididoPorNome: (nome: string) => `Por ${nome}`,
  cobrancaAtualizada: 'Pronto: a cobrança foi atualizada.',
  cobrancaCriada: 'Cobrança criada.',
  cobrancasCriadas: 'Cobranças criadas.',
  verCobranca: 'Ver cobrança',
  verCobrancas: 'Ver cobranças',
  criarOutra: 'Criar outra',
  criarOutras: 'Criar outras',
  // O mesmo aviso do site, palavra por palavra (RF-186).
  avisoDoComprovante:
    'Antes de anexar, cubra CPF, agência e conta, seus ou de outra pessoa. Deixe à vista a data, o valor, ' +
    'quem recebeu e o código da transação. O sistema não cobre nada, e o arquivo enviado não pode ser ' +
    'apagado nem trocado.',
  comprovanteEscolhido: (nome: string) => `Comprovante escolhido: ${nome}`,
  nomeFotoCamera: 'foto.jpg',
  semPermissaoCamera: 'Sem a permissão da câmera. Escolha da galeria ou um arquivo.',
  fotoPerdida: 'A foto não chegou. Tente de novo.',
  falhaPrepararFoto: 'Não foi possível usar esta foto. Escolha outra.',
  erroNaoPodeCancelarCobranca: 'Não é possível cancelar esta cobrança agora.',
  campoForma: 'Forma',
  campoDataPagamento: 'Data do pagamento',
  tirarFoto: 'Tirar foto',
  escolherDaGaleria: 'Escolher da galeria',
  escolherArquivo: 'Escolher arquivo',
  trocar: 'Trocar',
  remover: 'Remover',
  campoRecebedor: 'Recebedor',
  escolhaUmaPessoa: 'Escolha uma pessoa',
  buscarPessoa: 'Buscar pessoa',
  nenhumaPessoaEncontrada: 'Nenhuma pessoa encontrada.',
  campoDecisao: 'Decisão',
  decisaoManterCobranca: 'Manter cobrança',
  decisaoIsentarCobranca: 'Isentar cobrança',
  decisaoCancelarCobranca: 'Cancelar cobrança',
  secaoParcelas: 'Parcelas',
  valorDaParcela: (numero: number) => `Valor da parcela ${numero} (R$)`,
  vencimentoDaParcela: (numero: number) => `Vencimento da parcela ${numero}`,
  adicionarParcela: 'Adicionar parcela',
  removerParcela: 'Remover parcela',
  campoDevedor: 'Devedor',
  campoCategoria: 'Categoria',
  escolhaACategoria: 'Escolha a categoria',
  escolhaODiaDaSemana: 'Escolha o dia da semana',
  campoDescricao: 'Descrição',
  campoValorReais: 'Valor (R$)',
  campoVencimento: 'Vencimento',
  // Os títulos dos cartões dos formulários longos.
  dadosDaCobranca: 'Dados da cobrança',
  dadosDaEntrada: 'Dados da entrada',
  periodoEMotivo: 'Período e motivo',
  sobreOEvento: 'Sobre o evento',
  sobreODocumento: 'Sobre o documento',
  sobreAAta: 'Sobre a ata',
  conteudoDoComunicado: 'Conteúdo',
  campoLimiteInadimplencia: 'Limite de inadimplência (dias)',
  campoChavePix: 'Chave Pix',
  chavePadraoDoClube: 'Chave padrão do clube',
  todasAsPessoasComCargo: 'Todas as pessoas ativas com cargo',
  campoPessoas: 'Pessoas',
  criarCobranca: 'Criar cobrança',
  loteDosEscolhidos: (quantas: number, valores: [cada: string, total: string] | null) => {
    const deQuanto = valores ? ` de ${valores[0]}` : ''
    if (quantas === 1) return `Criar 1 cobrança${deQuanto}, para a pessoa escolhida.`
    const total = valores ? ` Total: ${valores[1]}.` : ''
    return `Criar ${quantas} cobranças${deQuanto}, uma para cada pessoa escolhida.${total}`
  },
  // A API não diz quantas são: sem o número, o total seria um palpite.
  loteDeTodos: (cada: string | null) =>
    `Criar uma cobrança${cada ? ` de ${cada}` : ''} para cada pessoa ativa com cargo. O total depende de ` +
    'quantas são hoje.',
  criarEmLote: 'Criar em lote',
  // O que cada nome quer dizer, atrás do ícone de informação. Os mesmos textos do site.
  explicacoes: {
    oQueE: (campo: string) => `O que é ${campo}?`,
    campos: {
      saldoLivre: {
        campo: 'Saldo livre',
        texto: 'O que dá para gastar hoje: o acumulado menos o comprometido.',
      },
      saldoAcumulado: {
        campo: 'Saldo acumulado',
        texto:
          'Tudo o que já entrou menos tudo o que já saiu. Só conta entrada validada e gasto ' +
          'liquidado.',
      },
      comprometido: {
        campo: 'Comprometido',
        texto:
          'Dinheiro de gastos já aprovados e ainda não liquidados. Está reservado, mesmo que já tenha ' +
          'sido enviado.',
      },
      esperandoValidacao: {
        campo: 'Esperando validação',
        texto:
          'Pagamentos e entradas registrados que alguém ainda precisa conferir. Só entram no saldo ' +
          'depois de validados.',
      },
      entradasDoMes: {
        campo: 'Entradas do mês',
        texto: 'Só o que foi validado ou liquidado no mês mostrado.',
      },
      saidasDoMes: {
        campo: 'Saídas do mês',
        texto: 'Só o que foi validado ou liquidado no mês mostrado.',
      },
      inadimplencia: {
        campo: 'Inadimplência',
        texto:
          'Cobranças vencidas e ainda não pagas. As que a pessoa questionou ficam de fora até a ' +
          'decisão.',
      },
      totalValidado: {
        campo: 'Total validado',
        texto: 'Soma das entradas já conferidas da lista, incluindo a devolução de sobras de gastos.',
      },
      origem: {
        campo: 'Origem',
        texto: 'De onde veio o dinheiro: um patrocínio, uma rifa, uma doação.',
      },
      evidencia: {
        campo: 'Evidência em texto',
        texto: 'Vale no lugar do comprovante: conte como o dinheiro entrou ou foi gasto.',
      },
      descricaoDaPrestacao: {
        campo: 'Descrição ou justificativa',
        texto: 'Vale no lugar do comprovante: conte como o dinheiro entrou ou foi gasto.',
      },
      limiteDeInadimplencia: {
        campo: 'Limite de inadimplência',
        texto: 'Quantos dias depois do vencimento a pessoa ainda tem antes de ser convocada a se explicar.',
      },
      emValidacao: {
        campo: 'Em validação',
        texto: 'A pessoa disse que pagou. Falta alguém conferir o pagamento.',
      },
      isentar: {
        campo: 'Isentar',
        texto: 'Dispensa a pessoa de pagar esta cobrança. O saldo não muda, porque nada tinha entrado.',
      },
      cancelar: {
        campo: 'Cancelar',
        texto: 'Encerra a cobrança, que deixa de ser devida. O saldo não muda, porque nada tinha entrado.',
      },
      perdoar: {
        campo: 'Perdoar',
        texto:
          'Apaga a dívida em atraso: a pessoa não precisa mais pagar. O saldo não muda, porque nada ' +
          'tinha entrado.',
      },
      renegociar: {
        campo: 'Renegociar',
        texto:
          'Encerra esta cobrança e cria parcelas no lugar. O saldo só muda quando as parcelas forem ' +
          'pagas.',
      },
      estornar: {
        campo: 'Estornar',
        texto:
          'Desfaz um valor que já entrou, com um lançamento contrário. Ele sai do saldo na data do ' +
          'estorno.',
      },
      aPartirDe: {
        campo: 'A partir de',
        texto: 'Só são criadas as cobranças que vencem dessa data em diante. Sem data, vale a de hoje.',
      },
      diaDoVencimento: {
        campo: 'Dia do vencimento',
        texto: 'O dia em que cada cobrança vence. Na semanal, é o dia da semana.',
      },
      suspensao: {
        campo: 'Suspensão de cobrança',
        texto: 'Pausa a criação de novas cobranças recorrentes da pessoa. As que já existem continuam.',
      },
      prestacao: {
        campo: 'Prestação de contas',
        texto: 'Quem recebeu o dinheiro diz quanto gastou e mostra o comprovante.',
      },
      sobra: {
        campo: 'Devolução da sobra',
        texto: 'O que foi enviado e não foi gasto. Precisa voltar para o clube antes de liquidar.',
      },
      complemento: {
        campo: 'Complemento',
        texto: 'Pedido de mais dinheiro, quando o gasto passou do que foi enviado.',
      },
      liquidar: {
        campo: 'Liquidar',
        texto: 'Encerra o gasto depois de conferir as contas. É quando ele sai do saldo acumulado.',
      },
      aprovadorIndicado: {
        campo: 'Aprovador indicado',
        texto:
          'Quem vai decidir este pedido. A indicação é pedida porque você também poderia aprovar, e a ' +
          'decisão precisa ser de outra pessoa.',
      },
      contestar: {
        campo: 'Contestar',
        texto:
          'Devolve o pedido para a pessoa corrigir e enviar de novo. Recusar encerra o pedido, que só ' +
          'volta se for reaberto.',
      },
      acessoTotal: {
        campo: 'Acesso total',
        texto:
          'Vale para todas as permissões, as de hoje e as futuras, menos a auto-aprovação. Cuidar de ' +
          'usuários, cargos, setores e permissões continua só com o administrador.',
      },
      cargo: {
        campo: 'Cargo',
        texto:
          'A função da pessoa no clube. Ela recebe as permissões dadas ao cargo; sem cargo, só vê o ' +
          'básico.',
      },
      setor: {
        campo: 'Setor',
        texto: 'A área em que a pessoa atua. As permissões do setor se somam às do cargo.',
      },
      chavePadrao: {
        campo: 'Chave padrão',
        texto: 'A que vai nas cobranças novas quando nenhuma outra é escolhida.',
      },
      antecedencia: {
        campo: 'Antecedência',
        texto: 'Quantos dias antes do vencimento cada cobrança é criada.',
      },
      estornarGasto: {
        campo: 'Estornar gasto',
        texto:
          'Desfaz um gasto já liquidado, com um lançamento contrário. O valor volta ao saldo na data ' +
          'do estorno.',
      },
      valorNaoReembolsado: {
        campo: 'Valor não reembolsado',
        texto: 'O que foi gasto além do enviado e o clube não cobriu.',
      },
    },
    // Pelo código do tipo que a API manda. Um tipo novo aparece sem ícone.
    relatorios: {
      EXTRATO: {
        campo: 'Extrato',
        texto: 'Cada entrada e cada saída realizada no período, com o saldo no início e no fim.',
      },
      BALANCETE: {
        campo: 'Balancete',
        texto: 'Os totais do período por categoria, e as saídas também por setor.',
      },
      INADIMPLENCIA: {
        campo: 'Inadimplência',
        texto: 'Quem está devendo hoje, quanto e há quantos dias.',
      },
      EVENTOS: {
        campo: 'Eventos',
        texto: 'Os eventos do período, com o orçamento aprovado, o que foi gasto e as presenças.',
      },
      PRESTACAO_DE_CONTAS: {
        campo: 'Prestação de contas',
        texto:
          'Os gastos que receberam dinheiro no período: quanto foi aprovado, enviado, gasto e ' +
          'devolvido.',
      },
      FLUXO_DE_CAIXA: {
        campo: 'Fluxo de caixa',
        texto: 'Mês a mês, o que as cobranças previam pelo vencimento e o que de fato entrou e saiu.',
      },
      MEUS_DADOS: {
        campo: 'Meus dados',
        texto:
          'Os seus dados pessoais, as suas cobranças e os seus eventos, em planilhas dentro de um ' +
          'arquivo ZIP.',
      },
    } as Record<string, { campo: string; texto: string }>,
  },
  // Os campos de data, de mês e de hora, e o quadro que escolhe o dia.
  calendario: {
    mascaras: {
      dia: {
        formato: 'dd/mm/aaaa',
        incompleto: 'Data incompleta. Use dd/mm/aaaa.',
        invalido: 'Data inválida. Confira o dia, o mês e o ano, de 2000 a 2100.',
      },
      mes: {
        formato: 'mm/aaaa',
        incompleto: 'Mês incompleto. Use mm/aaaa.',
        invalido: 'Mês inválido. Confira o mês e o ano, de 2000 a 2100.',
      },
      hora: {
        formato: 'hh:mm',
        incompleto: 'Hora incompleta. Use hh:mm.',
        invalido: 'Hora inválida. Use de 00:00 a 23:59.',
      },
    },
    dicaDoFormato: (formato: string) => `Só números, no formato ${formato}.`,
    naoEntendido: (formato: string) => `Não entendemos o que foi colado. Use ${formato}.`,
    periodoInvertido: 'O fim do período vem antes do início.',
    abrir: (campo: string) => `Abrir calendário: ${campo}`,
    anoAnterior: 'Ano anterior',
    proximoAno: 'Próximo ano',
    limpar: 'Limpar',
    escolhido: 'escolhido',
    hoje: 'hoje',
    mesAtual: 'mês atual',
    periodosProntos: {
      ultimos7Dias: 'Últimos 7 dias',
      esteMes: 'Este mês',
      mesPassado: 'Mês passado',
      esteAno: 'Este ano',
      ultimos12Meses: 'Últimos 12 meses',
    },
    diasDaSemana: [
      'domingo',
      'segunda-feira',
      'terça-feira',
      'quarta-feira',
      'quinta-feira',
      'sexta-feira',
      'sábado',
    ] as readonly string[],
    diaPorExtenso: (semana: string, dia: number, mes: string) => `${semana}, ${dia} de ${mes}`,
  },
  situacoesDaCobranca: {
    ABERTA: 'Aberta',
    EM_VALIDACAO: 'Em validação',
    ATRASADA: 'Atrasada',
    PAGA: 'Paga',
    ISENTA: 'Isenta',
    CANCELADA: 'Cancelada',
    PERDOADA: 'Perdoada',
    RENEGOCIADA: 'Renegociada',
    ESTORNADA: 'Estornada',
  } as Record<string, string>,
  situacoesDoPagamento: {
    EM_VALIDACAO: 'Em validação',
    VALIDADO: 'Validado',
    REJEITADO: 'Rejeitado',
  } as Record<string, string>,
  situacoesDoQuestionamento: {
    ABERTO: 'Aberto',
    DECIDIDO: 'Decidido',
  } as Record<string, string>,
  decisoesDoQuestionamento: {
    MANTER: 'Manter cobrança',
    ISENTAR: 'Isentar cobrança',
    CANCELAR: 'Cancelar cobrança',
  } as Record<string, string>,
  acoesDaCobranca: {
    registrar_pagamento: 'Registrar pagamento',
    validar_pagamento: 'Validar pagamento',
    rejeitar_pagamento: 'Rejeitar pagamento',
    questionar: 'Questionar',
    decidir_questionamento: 'Decidir questionamento',
    isentar: 'Isentar',
    cancelar: 'Cancelar',
    justificar_divida: 'Justificar dívida',
    perdoar: 'Perdoar',
    renegociar: 'Renegociar',
    manter_divida: 'Manter dívida',
    estornar: 'Estornar',
  } as Record<string, string>,
  acoesDoHistoricoCobranca: {
    COBRANCA_CRIADA: 'Cobrança criada',
    COBRANCA_PAGAMENTO_REGISTRADO: 'Pagamento registrado',
    COBRANCA_PAGAMENTO_VALIDADO: 'Pagamento validado',
    COBRANCA_PAGAMENTO_REJEITADO: 'Pagamento rejeitado',
    COBRANCA_ATRASADA: 'Cobrança atrasada',
    COBRANCA_QUESTIONADA: 'Questionamento aberto',
    COBRANCA_QUESTIONAMENTO_DECIDIDO: 'Questionamento decidido',
    COBRANCA_ISENTA: 'Cobrança isenta',
    COBRANCA_CANCELADA: 'Cobrança cancelada',
    COBRANCA_DEVEDOR_CONVOCADO: 'Devedor convocado',
    COBRANCA_DIVIDA_JUSTIFICADA: 'Dívida justificada',
    COBRANCA_PERDOADA: 'Cobrança perdoada',
    COBRANCA_RENEGOCIADA: 'Cobrança renegociada',
    COBRANCA_DIVIDA_MANTIDA: 'Dívida mantida',
    COBRANCA_GERADA_RECORRENCIA: 'Cobrança gerada pela recorrência',
    COBRANCA_ESTORNADA: 'Cobrança estornada',
  } as Record<string, string>,
  // Financeiro — entradas sem devedor, recorrências e suspensões no app (RF-164, RF-170).
  opcaoEntradas: 'Entradas',
  opcaoRecorrencias: 'Recorrências',
  opcaoSuspensoes: 'Suspensões',
  totalValidado: (quantidade: number) => `Total validado (${quantidade})`,
  novaEntrada: 'Nova entrada',
  nenhumaEntrada: 'Nenhuma entrada encontrada.',
  devolucaoVinculada: 'Devolução vinculada a uma saída',
  entradaTitulo: 'Entrada',
  entradaDevolucaoTitulo: 'Entrada: devolução',
  rotuloOrigem: 'Origem',
  rotuloEvidencia: 'Evidência',
  registradaPor: 'Registrada por',
  decididaPor: 'Decidida por',
  abrirComprovanteComNome: (nome: string) => `Abrir comprovante (${nome})`,
  registrarEntrada: 'Registrar entrada',
  campoOrigem: 'Origem',
  campoData: 'Data',
  campoEvidenciaTexto: 'Evidência em texto',
  dicaDaEvidencia: 'Sem comprovante, explique aqui de onde veio o dinheiro.',
  campoComprovanteOpcional: 'Comprovante (opcional)',
  entradaRegistrada: 'Entrada registrada.',
  verEntrada: 'Ver entrada',
  registrarOutra: 'Registrar outra',
  entradaAtualizada: 'Pronto: a entrada foi atualizada.',
  situacoesDaEntrada: {
    EM_VALIDACAO: 'Em validação',
    VALIDADA: 'Validada',
    REJEITADA: 'Rejeitada',
    ESTORNADA: 'Estornada',
  } as Record<string, string>,
  acoesDaEntrada: {
    validar: 'Validar entrada',
    rejeitar: 'Rejeitar entrada',
    estornar: 'Estornar entrada',
  } as Record<string, string>,
  acoesDoHistoricoEntrada: {
    ENTRADA_REGISTRADA: 'Entrada registrada',
    ENTRADA_VALIDADA: 'Entrada validada',
    ENTRADA_REJEITADA: 'Entrada rejeitada',
    ENTRADA_ESTORNADA: 'Entrada estornada',
  } as Record<string, string>,
  novaRecorrencia: 'Nova recorrência',
  editarRecorrencia: 'Editar recorrência',
  nenhumaRecorrencia: 'Nenhuma recorrência encontrada.',
  opcaoAtivas: 'Ativas',
  filtroPessoa: 'Pessoa',
  filtroTodasAsPessoas: 'Todas',
  seloAtiva: 'Ativa',
  seloInativa: 'Inativa',
  diaDoVencimento: (dia: number) => `Dia ${dia}`,
  mesDoVencimento: (mes: number) => `Mês ${mes}`,
  editar: 'Editar',
  desativar: 'Desativar',
  avisoDesativarRecorrencia: 'A recorrência para de gerar novas cobranças; as já geradas continuam.',
  campoPessoa: 'Pessoa',
  campoPeriodicidade: 'Periodicidade',
  campoDiaDoVencimento: 'Dia do vencimento',
  campoMesDoVencimento: 'Mês do vencimento',
  campoAntecedencia: 'Antecedência (dias)',
  campoAPartirDe: 'A partir de (opcional)',
  criarRecorrencia: 'Criar recorrência',
  salvarAlteracoes: 'Salvar alterações',
  historicoDaRecorrencia: 'Histórico da recorrência',
  nenhumRegistro: 'Nenhum registro encontrado.',
  naoEncontrado: MENSAGENS_POR_CODIGO.NOT_FOUND as string,
  recorrenciaCriada: 'Recorrência criada.',
  verRecorrencias: 'Ver recorrências',
  recorrenciaAtualizada: 'Pronto: a recorrência foi atualizada.',
  periodicidades: {
    MENSAL: 'Mensal',
    SEMANAL: 'Semanal',
    ANUAL: 'Anual',
  } as Record<string, string>,
  acoesDoHistoricoRecorrencia: {
    RECORRENCIA_CRIADA: 'Recorrência criada',
    RECORRENCIA_ALTERADA: 'Recorrência alterada',
    RECORRENCIA_DESATIVADA: 'Recorrência desativada',
  } as Record<string, string>,
  novaSuspensao: 'Nova suspensão',
  nenhumaSuspensao: 'Nenhuma suspensão encontrada.',
  opcaoVigentes: 'Vigentes',
  periodoDaSuspensao: (inicio: string, fim: string) => `${inicio} a ${fim}`,
  suspensaoAPartirDe: (inicio: string) => `A partir de ${inicio}`,
  encerrar: 'Encerrar',
  avisoEncerrarSuspensao: 'Esta suspensão será encerrada e não impedirá as próximas cobranças.',
  campoRecorrenciaOpcional: 'Recorrência (opcional)',
  todasAsRecorrenciasDaPessoa: 'Todas as recorrências da pessoa',
  campoInicio: 'Início',
  campoFimOpcional: 'Fim (opcional)',
  suspender: 'Suspender',
  historicoDaSuspensao: 'Histórico da suspensão',
  suspensaoCriada: 'Suspensão criada.',
  verSuspensoes: 'Ver suspensões',
  suspensaoAtualizada: 'Pronto: a suspensão foi atualizada.',
  situacoesDaSuspensao: {
    VIGENTE: 'Vigente',
    ENCERRADA: 'Encerrada',
  } as Record<string, string>,
  acoesDoHistoricoSuspensao: {
    SUSPENSAO_CRIADA: 'Suspensão criada',
    SUSPENSAO_ENCERRADA: 'Suspensão encerrada',
    SUSPENSAO_ENCERRADA_DESATIVACAO: 'Suspensão encerrada por desativação',
  } as Record<string, string>,
  // Financeiro — saídas, estornos e lançamentos no app (RF-165, RF-168, RF-170).
  opcaoSaidas: 'Saídas',
  opcaoLancamentos: 'Lançamentos',
  estornosRegistrados: 'Estornos registrados',
  filasDaSaida: {
    todas: 'Todas',
    envio: 'Aguardando envio',
    prestacao: 'Prestações pendentes',
    atrasadas: 'Em atraso',
  } as Record<string, string>,
  filtroSetor: 'Setor',
  filtroSolicitante: 'Solicitante',
  filtroTodos: 'Todos',
  filtroEstado: 'Estado',
  aprovadoValor: (valor: string) => `Aprovado: ${valor}`,
  enviadoValor: (valor: string) => `Enviado: ${valor}`,
  categoriaESetor: (categoria: string, setor: string) => `${categoria} (${setor})`,
  nenhumaSaida: 'Nenhuma saída encontrada.',
  emAtraso: 'Em atraso',
  situacoesDaSaida: {
    AGUARDANDO_ENVIO: 'Aguardando envio',
    RECURSO_ENVIADO: 'Recurso enviado',
    EM_CONFERENCIA: 'Em conferência',
    LIQUIDADA: 'Liquidada',
    CANCELADA: 'Cancelada',
    ESTORNADA: 'Estornada',
  } as Record<string, string>,
  rotuloSolicitante: 'Solicitante',
  rotuloValorAprovadoTotal: 'Valor aprovado total',
  rotuloTotalEnviado: 'Total enviado',
  rotuloTotalGasto: 'Total gasto informado',
  rotuloDevolucoesValidadas: 'Devoluções validadas',
  rotuloDevolucoesEmValidacao: 'Devoluções em validação',
  rotuloValorNaoReembolsado: 'Valor não reembolsado',
  verSolicitacao: 'Ver solicitação',
  secaoLiquidacao: 'Liquidação',
  liquidadaPor: 'Liquidada por',
  rotuloValorEstornado: 'Valor estornado',
  rotuloMotivo: 'Motivo',
  registradoPor: 'Registrado por',
  secaoEnvios: 'Envios',
  rotuloComplemento: 'Complemento',
  abrirComprovanteDoEnvio: (nome: string) => `Abrir comprovante do envio (${nome})`,
  abrirComprovanteDoEnvioSemNome: 'Abrir comprovante do envio',
  nenhumEnvio: 'Nenhum envio registrado.',
  secaoPrestacoes: 'Prestações de contas',
  situacoesDaPrestacao: {
    VIGENTE: 'Vigente',
    DEVOLVIDA: 'Devolvida',
  } as Record<string, string>,
  prestacaoDevolvida: (motivo: string) => `Devolvida: ${motivo}`,
  abrirComprovanteDaPrestacao: (nome: string) => `Abrir comprovante da prestação (${nome})`,
  abrirComprovanteDaPrestacaoSemNome: 'Abrir comprovante da prestação',
  nenhumaPrestacao: 'Nenhuma prestação registrada.',
  secaoDevolucoes: 'Devoluções',
  abrirDevolucao: 'Abrir devolução',
  secaoComplementos: 'Complementos',
  situacoesDoComplemento: {
    EM_ANDAMENTO: 'Em andamento',
    APROVADO: 'Aprovado',
    RECUSADO: 'Recusado',
    CANCELADO: 'Cancelado',
  } as Record<string, string>,
  verSolicitacaoDoComplemento: 'Ver solicitação do complemento',
  acoesDaSaida: {
    enviar_recurso: 'Enviar recurso',
    prestar_contas: 'Prestar contas',
    devolver_prestacao: 'Devolver prestação',
    devolver_sobra: 'Devolver sobra',
    liquidar: 'Liquidar',
    estornar: 'Estornar',
    pedir_complemento: 'Pedir complemento',
  } as Record<string, string>,
  campoValorEnviado: 'Valor enviado (R$)',
  complementoAprovado: (valor: string) => `Complemento aprovado: ${valor}`,
  campoComprovanteDoEnvio: 'Comprovante do envio',
  campoTotalGasto: 'Total gasto (R$)',
  campoDescricaoOuJustificativa: 'Descrição ou justificativa',
  campoValorDevolvido: 'Valor devolvido (R$)',
  campoDataOpcional: 'Data (opcional)',
  campoJustificativaDaLiquidacao:
    'Justificativa (obrigatória se o gasto passou do enviado e não haverá reembolso)',
  saidaAtualizada: 'Pronto: a saída foi atualizada.',
  devolucaoRegistrada: 'Devolução registrada.',
  acoesDoHistoricoSaida: {
    SAIDA_ABERTA: 'Saída aberta',
    RECURSO_ENVIADO: 'Recurso enviado',
    PRESTACAO_REGISTRADA: 'Prestação de contas registrada',
    PRESTACAO_DEVOLVIDA: 'Prestação devolvida para correção',
    PRESTACAO_ATRASADA_NOTIFICADA: 'Prestação atrasada notificada',
    DEVOLUCAO_REGISTRADA: 'Devolução registrada',
    COMPLEMENTO_SOLICITADO: 'Complemento solicitado',
    COMPLEMENTO_APROVADO: 'Complemento aprovado',
    COMPLEMENTO_RECUSADO: 'Complemento recusado',
    COMPLEMENTO_CANCELADO: 'Complemento cancelado',
    COMPLEMENTO_REABERTO: 'Complemento de volta à análise',
    SAIDA_LIQUIDADA: 'Saída liquidada',
    SAIDA_CANCELADA: 'Saída cancelada',
    ESTORNO_REGISTRADO: 'Estorno registrado',
    ORCAMENTO_DE_EVENTO_CANCELADO: 'Orçamento do evento cancelado',
  } as Record<string, string>,
  abrirASaida: 'Abrir a saída',
  alvoDoEstorno: 'Alvo do estorno',
  alvosDoEstorno: {
    SAIDA: 'Saída',
    ENTRADA: 'Entrada',
    COBRANCA: 'Cobrança',
  } as Record<string, string>,
  abrirORegistro: 'Abrir o registro',
  nenhumEstorno: 'Nenhum estorno registrado.',
  tiposDoLancamento: {
    COBRANCA: 'Cobrança',
    ENTRADA: 'Entrada',
    SAIDA: 'Saída',
    ESTORNO: 'Estorno',
  } as Record<string, string>,
  tipoComDevolucao: (tipo: string) => `${tipo} (devolução)`,
  estadosDoLancamento: {
    EM_ABERTO: 'Em aberto',
    EM_VALIDACAO: 'Em validação',
    REALIZADO: 'Realizado',
    ENCERRADO_SEM_VALOR: 'Encerrado sem valor',
    ESTORNADO: 'Estornado',
  } as Record<string, string>,
  realizadoValor: (valor: string) => `Realizado: ${valor}`,
  realizadoEm: (data: string) => `Realizado em ${data}`,
  nenhumLancamento: 'Nenhum lançamento com esses filtros.',
  nenhumLancamentoAinda: 'Nenhum lançamento ainda.',
  // Formulário do gasto: pedir gasto, pedir complemento, reenviar e editar (RF-165, RF-163, RF-035).
  pedirGasto: 'Pedir gasto',
  acoesDaVersaoDoGasto: {
    reenviar: 'Reenviar',
    editar: 'Editar',
  } as Record<string, string>,
  campoDescricaoGeral: 'Descrição geral',
  campoCategoriaDeSaida: 'Categoria de saída',
  campoSetor: 'Setor',
  itensDoGasto: 'Itens do gasto',
  descricaoDoItem: (numero: number) => `Descrição do item ${numero}`,
  valorDoItem: (numero: number) => `Valor do item ${numero} (R$)`,
  adicionarItem: 'Adicionar item',
  removerItem: (numero: number) => `Remover item ${numero}`,
  campoCotacaoOpcional: 'Cotação (opcional)',
  cotacaoEscolhida: (nome: string) => `Cotação escolhida: ${nome}`,
  cotacaoMantida: (nome: string | null) => (nome ? `Cotação mantida: ${nome}` : 'Cotação mantida'),
  trocarCotacao: 'Trocar cotação',
  manterCotacao: 'Manter a cotação atual',
  campoAprovadorIndicado: 'Aprovador indicado',
  escolhaQuemDecide: 'Escolha quem vai decidir este pedido.',
  ninguemParaIndicar: 'Ninguém disponível para indicar.',
  enviarSolicitacao: 'Enviar solicitação',
  campoDescricaoDoComplemento: 'Descrição do complemento (opcional)',
  complementoSolicitado: 'Complemento solicitado.',
  campoJustificativaOpcional: 'Justificativa (opcional)',
  confiraOsItens: 'Confira os itens.',
  // Eventos e calendário no app (RF-166, RF-160, RF-035).
  secaoClube: 'Clube',
  atalhos: { decidir: 'Decidir', cobrancas: 'Cobranças' },
  destaque: {
    proximaCobranca: (vencimento: string) => `Sua próxima cobrança · vence ${vencimento}`,
    abrirCobranca: 'Abrir cobrança',
    semCobranca: 'Nenhuma cobrança em aberto',
    emDia: 'Você está em dia',
    atrasadas: 'Cobranças atrasadas',
    emAberto: 'Cobranças em aberto',
    verCobrancas: 'Ver cobranças',
  },
  inicioEventos: 'Eventos',
  eventosTitulo: 'Eventos',
  proporEvento: 'Propor evento',
  opcaoCalendario: 'Calendário',
  opcaoTodosOsEventos: 'Todos os eventos',
  mesAnterior: 'Mês anterior',
  proximoMes: 'Próximo mês',
  meses: [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
  ] as readonly string[],
  nomeDoMes: (mes: string, ano: number) => `${mes} de ${ano}`,
  diasDaSemana: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as readonly string[],
  cabecalhoDoDia: (diaDaSemana: string, data: string) => `${diaDaSemana}, ${data}`,
  hoje: 'Hoje',
  horaELocal: (hora: string, local: string) => `${hora} · ${local}`,
  dataHoraELocal: (data: string, hora: string, local: string) => `${data} às ${hora} · ${local}`,
  realizado: 'Realizado',
  nenhumEventoNoMes: 'Nenhum evento neste mês.',
  nenhumEventoEncontrado: 'Nenhum evento encontrado.',
  situacoesDoEvento: {
    EM_APROVACAO: 'Em aprovação',
    PUBLICADO: 'Publicado',
    RECUSADO: 'Recusado',
    REALIZADO: 'Realizado',
    CANCELADO: 'Cancelado',
  } as Record<string, string>,
  linhaDoEvento: (data: string, hora: string, local: string, categoria: string) =>
    `${data} às ${hora} · ${local} · ${categoria}`,
  envolveCustoSufixo: ' · envolve custo',
  propostoPor: (nome: string) => `Proposto por ${nome}`,
  realizadoEmPor: (data: string, nome: string) => `Realizado em ${data} por ${nome}`,
  motivoDoEvento: (motivo: string) => `Motivo: ${motivo}`,
  canceladoPeloSistema: (motivo: string) => `Cancelado pelo sistema: ${motivo}`,
  canceladoPor: (nome: string, motivo: string) => `Cancelado por ${nome}: ${motivo}`,
  solicitacaoDoEvento: 'Solicitação do evento',
  orcamentoDoEvento: 'Orçamento',
  versaoDecidida: (numero: number, decisao: string, nome: string) =>
    `Versão ${numero}: ${decisao} por ${nome}`,
  verASolicitacao: 'Ver a solicitação',
  saidaComSituacao: (situacao: string) => `Saída: ${situacao}`,
  presencasTitulo: 'Presenças',
  vao: (nomes: string) => `Vão: ${nomes}`,
  naoVao: (nomes: string) => `Não vão: ${nomes}`,
  naoResponderam: (nomes: string) => `Não responderam: ${nomes}`,
  ninguem: 'ninguém',
  vou: 'Vou',
  naoVou: 'Não vou',
  acoesDoEvento: {
    editar: 'Editar evento',
    reabrir: 'Reabrir evento',
    vincular_orcamento: 'Abrir orçamento',
    confirmar_realizacao: 'Confirmar realização',
    cancelar: 'Cancelar evento',
  } as Record<string, string>,
  campoJustificativaDoEvento: 'Justificativa',
  campoDataEmQueAconteceu: 'Data em que aconteceu (opcional)',
  campoMotivoDataDiferente: 'Motivo da data diferente',
  dicaDaDataEmQueAconteceu: 'Sem data, vale a de hoje.',
  dicaDoMotivoDataDiferente:
    'Opcional se o evento aconteceu no dia previsto; em outro dia, é obrigatório.',
  campoMotivoCancelamento: 'Motivo do cancelamento',
  editarEventoTitulo: 'Editar evento',
  campoTituloDoEvento: 'Título',
  campoDescricaoOpcional: 'Descrição (opcional)',
  campoDataDoEvento: 'Data',
  campoHoraDoEvento: 'Hora',
  campoLocal: 'Local',
  campoCategoriaDoEvento: 'Categoria',
  campoEnvolveCusto: 'Envolve custo',
  dicaDoCusto:
    'Ligue se o evento vai gastar dinheiro do clube. Depois da proposta, quem aprova eventos ainda abre o ' +
    'orçamento, e o evento só entra no calendário com os dois aprovados.',
  campoJustificativaSeRecusado: 'Justificativa (obrigatória se recusado)',
  salvarEdicao: 'Salvar edição',
  abrirOrcamento: 'Abrir orçamento',
  campoDescricaoDoOrcamento: 'Descrição do orçamento',
  descricaoSugeridaDoOrcamento: (titulo: string) => `Orçamento: ${titulo}`,
  eventoAtualizado: 'Pronto: o evento foi atualizado.',
  orcamentoAberto: 'Orçamento aberto.',
  conteudoDoEvento: 'Conteúdo do evento',
  rotuloTitulo: 'Título',
  rotuloDataEHora: 'Data e hora',
  rotuloLocal: 'Local',
  rotuloCategoriaDoEvento: 'Categoria',
  envolveCusto: 'Envolve custo',
  semCusto: 'Sem custo',
  dataEHora: (data: string, hora: string) => `${data} às ${hora}`,
  abrirOEvento: 'Abrir o evento',
  acoesDoHistoricoEvento: {
    EVENTO_PROPOSTO: 'Evento proposto',
    EVENTO_EDITADO: 'Evento editado',
    EVENTO_REABERTO: 'Evento reaberto',
    ORCAMENTO_VINCULADO: 'Orçamento aberto',
    ORCAMENTO_DESVINCULADO: 'Orçamento desligado do evento',
    EVENTO_PUBLICADO: 'Evento publicado',
    EVENTO_DESPUBLICADO: 'Evento saiu do calendário',
    EVENTO_RECUSADO: 'Evento recusado',
    PRESENCA_RESPONDIDA: 'Presença respondida',
    EVENTO_REALIZADO: 'Evento realizado',
    EVENTO_CANCELADO: 'Evento cancelado',
    AVISO_DE_REALIZACAO_ENVIADO: 'Aviso de realização enviado',
  } as Record<string, string>,
  inicioDocumentos: 'Documentos',
  documentosTitulo: 'Documentos',
  enviarDocumento: 'Enviar documento',
  registrarAta: 'Registrar ata',
  filtroArquivados: 'Arquivados',
  tiposDeDocumento: { DOCUMENTO: 'Documento', ATA: 'Ata' } as Record<string, string>,
  situacoesDoDocumento: { VIGENTE: 'Vigente', ARQUIVADO: 'Arquivado' } as Record<string, string>,
  situacoesDaVersao: { VIGENTE: 'Vigente', SUBSTITUIDA: 'Substituída' } as Record<string, string>,
  reuniaoDe: (data: string) => `reunião de ${data}`,
  linhaDoDocumento: (tipo: string, origem: string, versao: number, nome: string) =>
    [tipo, ...(origem ? [origem] : []), `versão ${versao}`, `enviado por ${nome}`].join(' · '),
  linhaDoCabecalhoDoDocumento: (tipo: string, origem: string, nome: string, data: string) =>
    [tipo, ...(origem ? [origem] : []), `enviado por ${nome} em ${data}`].join(' · '),
  abrirAVersaoVigente: 'Abrir a versão vigente',
  abrirAVersao: (numero: number) => `Abrir a versão ${numero}`,
  acoesDoDocumento: {
    nova_versao: 'Enviar nova versão',
    arquivar: 'Arquivar',
    desarquivar: 'Desarquivar',
  } as Record<string, string>,
  versoes: 'Versões',
  versaoComSituacao: (numero: number, situacao: string) => `Versão ${numero} · ${situacao}`,
  arquivoAnexado: 'Arquivo anexado',
  nomeETamanho: (nome: string, tamanho: string) => `${nome} · ${tamanho}`,
  enviadaPorEm: (nome: string, data: string) => `enviada por ${nome} em ${data}`,
  motivoDaVersao: (motivo: string) => `Motivo: ${motivo}`,
  comunicadosQueIndexam: 'Comunicados que indexam',
  nenhumDocumento: 'Nenhum documento encontrado.',
  campoTituloDoDocumento: 'Título',
  buscarPorTitulo: 'Buscar por título',
  campoCategoriaDoDocumento: 'Categoria',
  campoDataDaReuniao: 'Data da reunião',
  campoArquivo: 'Arquivo',
  arquivoEscolhido: (nome: string) => `Arquivo escolhido: ${nome}`,
  campoMotivoDaVersao: 'Motivo',
  avisoDeDadoPessoal:
    'Este documento ficará visível a todos os diretores. Não envie dado pessoal desnecessário.',
  documentoAtualizado: 'Pronto: o documento foi atualizado.',
  // Feed e comunicados no app (RF-167, RF-160).
  inicioFeed: 'Feed',
  feedTitulo: 'Feed',
  publicarComunicado: 'Publicar comunicado',
  despublicados: 'Despublicados',
  fixados: 'Fixados',
  tiposDeComunicado: { COMUNICADO: 'Comunicado', PAUTA: 'Pauta' } as Record<string, string>,
  reacoes: {
    CIENTE: 'Ciente',
    DE_ACORDO: 'De acordo',
    DUVIDA: 'Dúvida',
    COMEMORACAO: 'Comemoração',
  } as Record<string, string>,
  reacaoComContagem: (reacao: string, quantidade: number) => `${reacao} ${quantidade}`,
  linhaDoComunicado: (
    tipo: string,
    autor: string,
    dataHora: string,
    editado: boolean,
    fixado: boolean,
  ) =>
    [
      tipo,
      autor,
      dataHora,
      ...(editado ? ['editado'] : []),
      ...(fixado ? ['fixado'] : []),
    ].join(' · '),
  contagensDeReacao: (partes: readonly string[]) => partes.join(' · '),
  linhaDoComentario: (autor: string, dataHora: string, editado: boolean) =>
    [autor, dataHora, ...(editado ? ['editado'] : [])].join(' · '),
  comentarios: (quantidade: number) =>
    quantidade === 1 ? '1 comentário' : `${quantidade} comentários`,
  alguem: 'alguém',
  despublicadoPor: (nome: string, motivo: string) => `Despublicado por ${nome}: ${motivo}`,
  documentosDoComunicado: 'Documentos',
  quemReagiu: 'Quem reagiu',
  reacaoComNomes: (reacao: string, nomes: string) => `${reacao}: ${nomes}`,
  editarComunicado: 'Editar comunicado',
  fixar: 'Fixar',
  desafixar: 'Desafixar',
  despublicar: 'Despublicar',
  republicar: 'Republicar',
  acoesDoComunicado: {
    editar_comunicado: 'Editar comunicado',
    despublicar: 'Despublicar',
    republicar: 'Republicar',
    fixar: 'Fixar',
    desafixar: 'Desafixar',
  } as Record<string, string>,
  comentariosTitulo: 'Comentários',
  nenhumComentario: 'Nenhum comentário ainda.',
  campoSeuComentario: 'Seu comentário',
  comentar: 'Comentar',
  carregarMaisComentarios: 'Carregar mais comentários',
  oculto: 'Oculto',
  motivoDoComentario: (motivo: string) => `Motivo: ${motivo}`,
  editarComentario: 'Editar comentário',
  salvar: 'Salvar',
  ocultar: 'Ocultar',
  campoMotivoDaOcultacao: 'Motivo da ocultação',
  reexibir: 'Reexibir',
  campoTipoDeComunicado: 'Tipo',
  campoTituloDoComunicado: 'Título',
  campoTextoDoComunicado: 'Texto',
  documentosDaAba: 'Documentos da aba',
  nenhumDocumentoVigenteNaAba: 'Nenhum documento vigente na aba.',
  carregarMaisDocumentos: 'Carregar mais documentos',
  publicar: 'Publicar',
  nenhumComunicadoPublicado: 'Nenhum comunicado publicado ainda.',
  nenhumComunicadoEncontrado: 'Nenhum comunicado encontrado.',
  nenhumComunicadoDespublicado: 'Nenhum comunicado despublicado.',
  comunicadoAtualizado: 'Pronto: o comunicado foi atualizado.',
  // Painel do "Início" (RF-168, RF-102, RF-103). Os valores chegam formatados e as contagens, da API.
  painel: {
    entradas: 'Entradas',
    saidas: 'Saídas',
    resultado: 'Resultado',
    saldoAcumulado: 'Saldo acumulado',
    ateHoje: 'Até hoje',
    noFimDoMes: 'No fim do mês',
    aReceberNoMes: 'A receber no mês',
    cobrancas: (n: number) => (n === 1 ? '1 cobrança' : `${n} cobranças`),
    verLancamentos: 'Ver os lançamentos do mês',
    graficoDoMes: 'Entradas e saídas do mês',
    numerosDoMes: 'Números do mês',
    // O mês curto fica na tela; o leitor de tela recebe o mês por extenso e o valor.
    emMesCurto: (nome: string, mes: string) => `${nome} em ${mes.slice(0, 3)}.`,
    noMes: (nome: string, mes: string, valor: string) => `${nome} em ${mes}: ${valor}`,
    hoje: (data: string) => `Hoje, ${data}`,
    saldoLivre: 'Saldo livre hoje',
    // A conta do saldo: o acumulado, menos o comprometido, é o livre. Sem o acumulado, não há conta.
    acumulado: 'Acumulado',
    menosComprometido: 'Menos comprometido',
    comprometido: 'Comprometido',
    parteDoSaldo: (nome: string, valor: string) => `${nome}: ${valor}`,
    esperandoValidacao: 'Esperando validação',
    pagamentosEEntradas: (pagamentos: number, valorDeles: string, entradas: number, valor: string) =>
      `${pagamentos === 1 ? '1 pagamento' : `${pagamentos} pagamentos`} ${valorDeles} · ` +
      `${entradas === 1 ? '1 entrada' : `${entradas} entradas`} ${valor}`,
    fila: 'Na sua fila',
    toqueParaDecidir: 'toque para decidir',
    naSuaFila: (n: number) => `${n} na sua fila`,
    emAnalise: (tipos: readonly { nome: string; quantidade: number }[]) =>
      `${tipos.map(({ nome, quantidade }) => `${nome} ${quantidade}`).join(' · ')} em análise`,
    prestacoes: 'Prestações de contas',
    aguardandoPrestacao: (n: number) => `${n} aguardando`,
    atrasoEConferencia: (emAtraso: number, emConferencia: number) =>
      `${emAtraso} em atraso, ${emConferencia} em conferência`,
    inadimplencia: 'Inadimplência',
    inadimplentes: (cobrancas: number, devedores: number) =>
      `${cobrancas === 1 ? '1 cobrança' : `${cobrancas} cobranças`} de ` +
      `${devedores === 1 ? '1 devedor' : `${devedores} devedores`}`,
    proximosEventos: 'Próximos eventos',
    eventoEm: (data: string, hora: string, categoria: string) => `${data} ${hora} · ${categoria}`,
    nenhumProximoEvento: 'Nenhum evento publicado pela frente.',
    verEventos: 'Ver eventos',
    ultimosComunicados: 'Últimos comunicados',
    comunicadoEm: (data: string, hora: string, fixado: boolean) =>
      `${data} ${hora}${fixado ? ' · Fixado' : ''}`,
    nenhumComunicado: 'Nenhum comunicado publicado.',
    verFeed: 'Ver feed',
    minhasCobrancas: 'Minhas cobranças',
    resumoDasCobrancas: (
      emAberto: number,
      valorEmAberto: string,
      atrasadas: number,
      valorAtrasado: string,
      emValidacao: number,
    ) =>
      `${emAberto} em aberto (${valorEmAberto}), ` +
      `${atrasadas === 1 ? '1 atrasada' : `${atrasadas} atrasadas`} (${valorAtrasado}) e ` +
      `${emValidacao} em validação.`,
    proximaCobranca: (descricao: string, valor: string, vencimento: string) =>
      `Próxima: ${descricao}, ${valor}, vence em ${vencimento}.`,
    verMinhasCobrancas: 'Ver minhas cobranças',
    classificacaoPendente:
      'Seu cadastro está concluído e aguarda a classificação pelo administrador do clube.',
    naoLidas: (n: number) => {
      if (n === 0) return 'Você não tem notificações não lidas.'
      return n === 1 ? 'Você tem 1 notificação não lida.' : `Você tem ${n} notificações não lidas.`
    },
    abrirNotificacoes: 'Abrir notificações',
    erroAoCarregar: (mensagem: string) => `Não foi possível carregar o painel: ${mensagem}`,
    semPainelSemRede: 'O painel aparece quando a conexão voltar.',
  },
  perfil: {
    titulo: 'Meu perfil',
    tituloDeOutro: 'Perfil',
    verPerfil: 'Ver perfil',
    avisoDeAuditoria: 'Esta consulta fica registrada na auditoria.',
    semRede: 'O perfil aparece quando a conexão voltar.',
    cadastro: 'Cadastro',
    situacaoAtivo: 'Situação: Ativo',
    situacaoDesativado: 'Situação: Desativado',
    cargo: (nome: string) => `Cargo: ${nome}`,
    semCargo: 'Sem cargo',
    setores: (nomes: string) => `Setores: ${nomes}`,
    cadastroEm: (data: string, hora: string) => `Cadastro em ${data} ${hora}`,
    meuAcesso: 'Meu acesso',
    nenhumaPermissao: 'Nenhuma permissão concedida ainda.',
    historico: 'Histórico de pagamentos',
    linhaDaCobranca: (situacao: string, valor: string, vencimento: string) =>
      `${situacao} · ${valor} · vence em ${vencimento}`,
    linhaDoPagamento: (forma: string, data: string, situacao: string) => `${forma} · ${data} · ${situacao}`,
    formas: { COMPROVANTE: 'Comprovante', EM_MAO: 'Em mão' } as Record<string, string>,
    abrirCobranca: 'Abrir cobrança',
    carregarMaisCobrancas: 'Carregar mais cobranças',
    nenhumaCobranca: 'Nenhuma cobrança.',
    eventosRelacionados: 'Eventos relacionados',
    linhaDoEvento: (quando: string, local: string, situacao: string, papel: string) =>
      `${quando} · ${local} · ${situacao} · ${papel}`,
    papeis: {
      PROPONENTE: 'Propôs',
      PRESENCA: 'Respondeu à presença',
      PROPONENTE_E_PRESENCA: 'Propôs e respondeu à presença',
    } as Record<string, string>,
    respostas: { VOU: 'Vou', NAO_VOU: 'Não vou' } as Record<string, string>,
    comResposta: (linha: string, resposta: string) => `${linha} (${resposta})`,
    carregarMaisEventos: 'Carregar mais eventos',
    nenhumEvento: 'Nenhum evento.',
  },
  relatorios: {
    titulo: 'Relatórios',
    pedirRelatorio: 'Pedir relatório',
    relatorio: 'Relatório',
    formato: 'Formato',
    mes: 'Mês',
    de: 'De',
    ate: 'Até',
    doMes: 'Do mês',
    ateOMes: 'Até o mês',
    soPendentes: 'Só pendentes',
    prazoDoArquivo: 'O arquivo fica disponível por 7 dias depois de pronto.',
    limiteDaTela: 'Na tela cabem até 12 meses.',
    pedir: 'Pedir',
    verNaTela: 'Ver na tela',
    verAgora: 'Ver agora',
    extratoDoMes: 'Extrato do mês',
    inadimplenciaDeHoje: 'Inadimplência de hoje',
    pedirEm: (formato: string) => `Pedir em ${formato}`,
    resumo: 'Resumo',
    semRegistros: 'Nenhum registro.',
    relatorioVazio: 'Nenhum registro neste relatório.',
    linhasMostradas: (vistas: string, total: string) => `Mostrando ${vistas} de ${total} linhas.`,
    mudouNoMeio: 'Este relatório mudou enquanto você lia. Puxe a tela para baixo para carregar de novo.',
    sim: 'Sim',
    nao: 'Não',
    pedidoNaFila: 'Pedido na fila. Você recebe um aviso quando o arquivo ficar pronto.',
    formaDesconhecida: 'Este relatório ainda não pode ser pedido pelo app.',
    meusRelatorios: 'Meus relatórios',
    pedidoDoAviso: 'Pedido do aviso',
    situacoes: {
      NA_FILA: 'Na fila',
      GERANDO: 'Gerando',
      PRONTO: 'Pronto',
      FALHOU: 'Falhou',
      EXPIRADO: 'Expirado',
    } as Record<string, string>,
    periodo: (de: string, ate: string) => `${de} a ${ate}`,
    comSoPendentes: (periodo: string) => `${periodo}, só pendentes`,
    pedidoEm: (data: string, hora: string) => `Pedido em ${data} ${hora}`,
    disponivelAte: (data: string, hora: string) => `Disponível até ${data} ${hora}`,
    indisponivel: 'O arquivo deste relatório não está disponível.',
    abrir: 'Abrir',
    pedirDeNovo: 'Pedir de novo',
    nenhum: 'Você ainda não pediu nenhum relatório.',
    semRede: 'Os relatórios aparecem quando a conexão voltar.',
    abrirMeusDadosTitulo: 'Abrir Meus dados?',
    abrirMeusDadosTexto:
      'O arquivo tem os seus dados pessoais e as suas cobranças. O aplicativo que abrir o arquivo pode ' +
      'guardar uma cópia, que o Club Manager não apaga.',
  },
  itemNaLista: 'Pronto: o novo item está na lista.',
  alteracaoSalva: 'Pronto: a alteração foi salva.',
  comentarioPublicado: 'Pronto: o comentário foi publicado.',
  // Administração no app (RF-169). Rótulos de situação e de histórico como no site.
  catalogos: {
    motivos: {
      titulo: 'Motivos de decisão',
      tipo: 'Tipo de decisão',
      escolhaOTipo: 'Escolha o tipo',
      novo: 'Novo motivo',
      criar: 'Criar',
      textoDoMotivo: 'Texto do motivo',
      editar: 'Editar',
      salvar: 'Salvar',
      desativar: 'Desativar',
      reativar: 'Reativar',
      inativo: 'Inativo',
      nenhum: 'Nenhum motivo cadastrado.',
      confirmarDesativar:
        'Este motivo deixa de aparecer nas novas decisões. Decisões já registradas mantêm o texto original.',
    },
    financeiras: {
      titulo: 'Categorias financeiras',
      nova: 'Nova categoria',
      nome: 'Nome',
      natureza: 'Natureza',
      naturezas: { ENTRADA: 'Entrada', SAIDA: 'Saída' },
      criar: 'Criar categoria',
      novoNome: 'Novo nome da categoria',
      renomear: 'Renomear',
      salvar: 'Salvar nome',
      desativar: 'Desativar',
      reativar: 'Reativar',
      inativa: 'Inativa',
      nenhuma: 'Nenhuma categoria financeira.',
      repetida: 'Já existe uma categoria com este nome e natureza.',
      confirmarDesativar: (nome: string) =>
        `A categoria "${nome}" sai das opções para novos lançamentos. Os registros antigos mantêm a ` +
        'categoria.',
    },
    pix: {
      titulo: 'Chaves Pix',
      nova: 'Nova chave Pix',
      tipo: 'Tipo da chave',
      tipos: {
        EMAIL: 'E-mail',
        TELEFONE: 'Telefone',
        CNPJ: 'CNPJ',
        CPF: 'CPF',
        ALEATORIA: 'Chave aleatória',
      } as Record<string, string>,
      avisoDoCpf:
        'Atenção (LGPD): o CPF cadastrado como chave Pix é um dado pessoal do titular exibido nas ' +
        'cobranças para pagamento. Prefira CNPJ do clube, e-mail institucional ou chave aleatória.',
      chave: 'Chave',
      nomeDoRecebedor: 'Nome do recebedor',
      cidade: 'Cidade',
      definirPadrao: 'Definir como chave padrão',
      cadastrar: 'Cadastrar chave Pix',
      padrao: 'Padrão',
      inativa: 'Inativa',
      editar: 'Editar',
      salvar: 'Salvar chave',
      marcarPadrao: 'Marcar padrão',
      desativar: 'Desativar',
      reativar: 'Reativar',
      nenhuma: 'Nenhuma chave Pix cadastrada.',
      linha: (tipo: string, chave: string, nome: string, cidade: string) =>
        `${tipo}: ${chave} — ${nome} (${cidade})`,
      tituloAoSalvar: 'Salvar',
      confirmarSalvar:
        'As próximas cobranças com esta chave usam os dados novos. Confira a chave e o recebedor.',
      confirmarCadastrar:
        'A chave passa a poder ser escolhida em cobranças e recorrências. Confira a chave e o recebedor.',
      confirmarReativar:
        'A chave volta a poder ser escolhida, e as recorrências paradas por ela voltam a gerar cobranças.',
      confirmarCadastrarPadrao:
        'Ela passa a ser a chave padrão, e as próximas cobranças a usam. Confira a chave e o recebedor.',
      confirmarMarcarPadrao:
        'Esta chave passa a ser usada por padrão nas novas cobranças, no lugar da chave padrão atual.',
      confirmarDesativar:
        'Esta chave deixa de aparecer nas novas cobranças. Cobranças já emitidas mantêm a chave gravada.',
      confirmarDesativarPadrao:
        'Esta chave deixa de ser a padrão e sai das novas cobranças. Cobranças já emitidas mantêm a ' +
        'chave gravada.',
    },
    simples: {
      tipos: {
        eventos: {
          titulo: 'Categorias de evento',
          nova: 'Nova categoria de evento',
          nenhuma: 'Nenhuma categoria de evento.',
          confirmarDesativar: (nome: string) =>
            `A categoria "${nome}" sai das opções para novos eventos. Eventos antigos mantêm a categoria.`,
        },
        documentos: {
          titulo: 'Categorias de documento',
          nova: 'Nova categoria de documento',
          nenhuma: 'Nenhuma categoria de documento.',
          confirmarDesativar: (nome: string) =>
            `A categoria "${nome}" sai das opções para novos documentos. Documentos antigos mantêm a ` +
            'categoria.',
        },
      },
      novaCategoria: 'Nova categoria',
      criar: 'Criar categoria',
      novoNome: 'Novo nome',
      renomear: 'Renomear',
      salvar: 'Salvar',
      desativar: 'Desativar',
      reativar: 'Reativar',
      inativa: 'Inativa',
    },
  },
  marca: {
    botao: 'Marca',
    titulo: 'Personalização da marca',
    identidade: 'Identidade e cores',
    identidadeExplicacao: 'Configure o nome do clube, a paleta base e o tema padrão.',
    nomeDoClube: 'Nome do clube',
    corPrimaria: 'Cor primária',
    corSecundaria: 'Cor secundária',
    corAcento: 'Cor acento',
    temaPadrao: 'Tema padrão',
    salvar: 'Salvar identidade',
    salva: 'Identidade salva com sucesso.',
    avisosDeContraste: 'Cores ajustadas para o texto ficar fácil de ler:',
    avisoDeContraste: (aviso: {
      tema: string
      papel: string
      cor_original: string
      cor_ajustada: string
      contraste: number
    }) =>
      `Tema ${aviso.tema} (${aviso.papel}): ${aviso.cor_original} ajustado para ` +
      `${aviso.cor_ajustada} (contraste ${aviso.contraste}:1).`,
    ativos: 'Escudo, símbolo e ícones dos módulos',
    ativosExplicacao:
      'Aceita apenas PNG ou WebP validados no servidor; arquivos substituídos continuam preservados ' +
      'na auditoria. Os ícones dos módulos valem no site.',
    slots: {
      escudo: 'Escudo',
      simbolo_secundario: 'Símbolo secundário',
      inicio: 'Ícone Início',
      aprovacoes: 'Ícone Aprovações',
      financeiro: 'Ícone Financeiro',
      eventos: 'Ícone Eventos',
      comunicacao: 'Ícone Comunicação',
      relatorios: 'Ícone Relatórios',
    },
    limiteDoEscudo: 'PNG ou WebP até 2 MB (2048×2048 px)',
    limiteDoIcone: 'PNG ou WebP até 512 KB (512×512 px)',
    enviar: (slot: string) => `Enviar ${slot}`,
    remover: (slot: string) => `Remover ${slot}`,
    enviado: (slot: string) => `${slot} enviado. Toque em "Salvar identidade" para vincular.`,
    enviadoNoSlot: (largura: number, altura: number) =>
      `Enviado (${largura}×${altura} px) — salve a identidade para aplicar.`,
    marcadoParaRemocao: (slot: string) => `${slot} marcado para remoção ao salvar.`,
    remocaoNoSlot: 'Marcado para remoção ao salvar.',
    falhaAoPreparar: 'Não foi possível preparar o arquivo escolhido.',
    imagemSemResposta: 'O servidor não respondeu. Escolha a imagem de novo para enviá-la.',
    restaurar: 'Restaurar padrão neutro',
    restaurarExplicacao:
      'Volta nome, cores e tema padrão ao neutro e desvincula os ativos sem apagar registros.',
    justificativa: 'Justificativa da restauração (opcional)',
    botaoRestaurar: 'Restaurar padrão',
    restaurada: 'Identidade restaurada para o padrão neutro.',
    confirmarRestaurar:
      'Nome, cores e tema padrão voltam ao neutro e o escudo, o símbolo e os ícones atuais são ' +
      'desvinculados. Os registros continuam na auditoria.',
    historico: 'Histórico da marca',
    verHistorico: 'Ver histórico',
    semHistorico: 'Nenhuma alteração registrada ainda.',
    acoesDoHistorico: {
      MARCA_ATUALIZADA: 'Marca atualizada',
      ATIVO_DE_MARCA_ENVIADO: 'Ativo enviado',
      MARCA_RESTAURADA: 'Marca restaurada',
      ESTILO_CRIADO: 'Estilo criado',
      ESTILO_ALTERADO: 'Estilo alterado',
      ESTILO_DESATIVADO: 'Estilo desativado',
      ESTILO_REATIVADO: 'Estilo reativado',
    } as Record<string, string>,
  },
  permissoes: {
    itens: {
      cargos: { titulo: 'Cargos', novo: 'Novo cargo', nenhum: 'Nenhum cargo.', item: 'cargo' },
      setores: { titulo: 'Setores', novo: 'Novo setor', nenhum: 'Nenhum setor.', item: 'setor' },
    },
    titulo: 'Permissões',
    catalogo: 'Catálogo',
    concederTitulo: 'Conceder uma permissão',
    permissao: 'Permissão',
    escolha: 'Escolha…',
    concederA: 'Conceder a',
    alvos: { CARGO: 'Um cargo', SETOR: 'Um setor', USUARIO: 'Uma pessoa' },
    rotuloDoAlvo: { CARGO: 'Cargo', SETOR: 'Setor', USUARIO: 'Usuário' } as Record<string, string>,
    conceder: 'Conceder',
    jaExistia: 'Esta concessão já existia.',
    concessoesAtivas: 'Concessões ativas',
    desde: 'Desde',
    revogar: 'Revogar',
    nenhumaConcessao: 'Nenhuma concessão ativa.',
    confirmarConceder: (permissao: string, alvo: string) => `Conceder "${permissao}" a ${alvo}?`,
    confirmarRevogar: (permissao: string) =>
      `Quem só tinha "${permissao}" por esta concessão deixa de poder a partir de agora.`,
    nenhumaPermissao: 'Nenhuma permissão.',
    acessoTotalConcedido: 'Acesso total: concedido.',
    acessoTotalNaoConcedido: 'Acesso total: não concedido.',
    concederAcessoTotal: 'Conceder acesso total',
    revogarAcessoTotal: 'Revogar acesso total',
    confirmarConcederAcessoTotal: (nome: string) =>
      `${nome} passa a ter todas as permissões do catálogo, menos auto-aprovação e a administração do ` +
      'sistema. A pessoa é notificada.',
    confirmarRevogarAcessoTotal: (nome: string) =>
      `${nome} perde agora as permissões vindas do acesso total e recebe uma notificação.`,
    origens: {
      ADMIN: () => 'por ser admin',
      CARGO: (nome: string) => `pelo cargo ${nome}`,
      SETOR: (nome: string) => `pelo setor ${nome}`,
      INDIVIDUAL: () => 'por concessão individual',
      ACESSO_TOTAL: () => 'pelo acesso total',
    } as Record<string, (nome: string) => string>,
    classificacao: 'Classificação',
    cargo: 'Cargo',
    semCargo: 'Sem cargo',
    itemInativo: (nome: string) => `${nome} (inativo)`,
    salvarClassificacao: 'Salvar classificação',
    soAtivoEClassificado: 'Só usuário ativo pode ser classificado.',
    confirmarClassificar: (nome: string) =>
      `A classificação de ${nome} passa a valer agora, e a pessoa recebe uma notificação.`,
    confirmarTirarCargo: (nome: string) =>
      `${nome} fica sem cargo e sem setores, volta ao dashboard básico e recebe uma notificação.`,
    criar: 'Criar',
    ativo: 'Ativo',
    inativo: 'Inativo',
    renomear: 'Renomear',
    novoNome: 'Novo nome',
    salvar: 'Salvar',
    situacaoDoItem: {
      desativar: {
        rotulo: 'Desativar',
        confirmacao: (item: string, nome: string) =>
          `O ${item} ${nome} sai das opções de classificação e deixa de conceder permissões.`,
      },
      reativar: {
        rotulo: 'Reativar',
        confirmacao: (item: string, nome: string) =>
          `O ${item} ${nome} volta a aparecer nas opções e as concessões ligadas a ele voltam a valer.`,
      },
    },
  },
  aparelhos: {
    titulo: 'Aparelhos',
    meus: 'Meus aparelhos',
    esteAparelho: 'Este aparelho',
    plataforma: (codigo: string) => ({ ANDROID: 'Android', IOS: 'iOS' })[codigo] ?? codigo,
    entrouEm: (quando: string) => `Entrou em ${quando}`,
    ultimoUsoEm: (quando: string) => `Último uso em ${quando}`,
    encerrar: 'Encerrar',
    encerrarTodas: 'Encerrar todas',
    sairDeTodos: 'Sair de todos os aparelhos',
    nenhum: 'Nenhum aparelho com sessão ativa.',
    confirmarEncerrar: 'O aparelho precisará entrar de novo.',
    confirmarEsteAparelho: 'Você precisará entrar de novo neste aparelho.',
    confirmarTodos: (nome: string) => `Todos os aparelhos de ${nome} precisarão entrar de novo.`,
  },
  administracao: {
    titulo: 'Administração',
    usuarios: 'Usuários',
    convites: 'Convites',
    cadastro: 'Cadastro',
    situacoesDoUsuario: {
      AGUARDANDO_VERIFICACAO: 'Aguardando verificação',
      ATIVO: 'Ativo',
      INATIVO: 'Inativo',
    } as Record<string, string>,
    contaAnonimizada: 'Anonimizada',
    papeis: { ADMIN: 'Admin', DIRETOR: 'Diretor' } as Record<string, string>,
    comCargo: 'Com cargo',
    semCargo: 'Sem cargo',
    acoesDoUsuario: {
      desativar: {
        rotulo: 'Desativar',
        confirmacao: (nome: string) =>
          `${nome} perde o acesso agora, no site e no app, e sai de todos os aparelhos.`,
      },
      reativar: { rotulo: 'Reativar', confirmacao: (nome: string) => `${nome} volta a poder entrar.` },
      tornar_admin: {
        rotulo: 'Tornar admin',
        confirmacao: (nome: string) =>
          `${nome} passa a poder tudo no sistema, inclusive gerenciar usuários e permissões.`,
      },
      remover_admin: {
        rotulo: 'Tirar o papel de admin',
        confirmacao: (nome: string) => `${nome} deixa de ser admin agora.`,
      },
    },
    // Quem aguarda verificação, com os mesmos dizeres do site (RF-206 e RF-207).
    cadastroPendente: {
      prazo: 'Verificar até',
      prazoVencido: 'O prazo acabou.',
      reenviar: 'Reenviar o link',
      confirmarReenvio: (nome: string, email: string, ate: string) =>
        `Enviamos outro link de verificação para ${email}, o e-mail de ${nome}. O prazo continua o mesmo: ${ate}.`,
      reenviado: (email: string) =>
        `Pedimos o envio de outro link para ${email}. Se ele não chegar, confira com a pessoa se a caixa dela ` +
        'está cheia ou se o e-mail foi digitado errado.',
      recusasDoReenvio: { MUITAS_TENTATIVAS: 'Muitos envios na última hora. Espere para pedir de novo.' },
      // Outro admin excluiu, ou o sistema descartou, enquanto a tela estava aberta.
      jaSaiu:
        'Este cadastro não existe mais: ele foi excluído ou o prazo para verificar o e-mail acabou. Se a pessoa ' +
        'ainda precisar do acesso, gere outro convite.',
      excluir: 'Excluir cadastro',
      confirmarExclusao: (nome: string) =>
        `O cadastro de ${nome} sai do sistema, e não dá para desfazer. O nome de usuário e o e-mail ficam ` +
        'livres, e a pessoa precisa de outro convite.',
      excluido: 'Cadastro excluído. O nome de usuário e o e-mail ficaram livres. Gere outro convite.',
      irAosConvites: 'Ir para Convites',
    },
    // Os mesmos dizeres do site (RF-181 e RF-182).
    corrigirNome: {
      titulo: 'Corrigir nome',
      explicacao:
        'O nome novo aparece em todo o sistema, também nos registros antigos. O nome de usuário não muda.',
      avisoPorEmail: 'A pessoa recebe um e-mail avisando da correção.',
      campo: 'Nome',
      igual: 'Digite um nome diferente do atual.',
      enviar: 'Salvar nome',
      confirmacao: (atual: string, novo: string) => `${atual} passa a aparecer como ${novo} em todo o sistema.`,
      feito: (nome: string) => `Nome corrigido para ${nome}.`,
      recusas: {
        USUARIO_NAO_ESTA_ATIVO: 'Quem ainda não verificou o e-mail não pode ter o nome corrigido.',
        MUITAS_TENTATIVAS: 'Muitas correções na última hora. Espere para corrigir de novo.',
      },
    },
    trocarEmail: {
      titulo: 'Trocar e-mail',
      atual: (nome: string, email: string) => `E-mail atual de ${nome}: ${email}`,
      nadaMudaAgora:
        'Nada muda agora. Enviamos um link ao e-mail novo, e a troca só acontece quando a pessoa o abrir e ' +
        'digitar a senha da conta. O link vale 24 horas, e um pedido novo cancela o anterior.',
      depoisDaTroca:
        'O e-mail atual recebe um aviso. Quando a troca acontecer, as sessões da pessoa terminam, e ela entra ' +
        'de novo.',
      campo: 'E-mail novo',
      enviar: 'Enviar o link',
      confirmacao: (email: string) => `O link vai para ${email}. Confira o endereço antes de enviar.`,
      feito: (email: string) =>
        `Enviamos o link para ${email}. Ele vale 24 horas. O e-mail só muda quando a pessoa abrir o link e ` +
        'digitar a senha da conta.',
      recusas: {
        USUARIO_NAO_ESTA_ATIVO: 'Só uma conta ativa pode trocar de e-mail.',
        MUITAS_TENTATIVAS: 'Muitos pedidos de troca na última hora. Espere para pedir de novo.',
      },
    },
    gerarConvite: 'Gerar convite',
    explicacaoDoLink:
      'Copie o link e envie ao convidado. Ele só aparece agora, vale 24 horas e serve para um cadastro.',
    copiarLink: 'Copiar link',
    linkCopiado: 'Link copiado.',
    compartilhar: 'Compartilhar',
    regenerar: 'Regenerar',
    revogar: 'Revogar',
    geradoPor: (nome: string) => `Gerado por ${nome}`,
    geradoEm: (quando: string) => `Gerado em ${quando}`,
    expiraEm: (quando: string) => `Expira em ${quando}`,
    verHistorico: 'Ver histórico',
    nenhumConvite: 'Nenhum convite.',
    nenhumUsuario: 'Nenhum usuário encontrado.',
    confirmarRegenerar: 'O link atual deixa de funcionar e um novo é criado, com 24 horas.',
    confirmarRevogar: 'O link deixa de funcionar.',
    situacoesDoConvite: {
      ATIVO: 'Ativo',
      USADO: 'Usado',
      EXPIRADO: 'Expirado',
      REVOGADO: 'Revogado',
    } as Record<string, string>,
    acoesDoHistorico: {
      USUARIO_CLASSIFICADO: 'Classificado',
      CLASSIFICACAO_REMOVIDA: 'Cargo retirado',
      PERMISSAO_CONCEDIDA: 'Permissão concedida',
      PERMISSAO_REVOGADA: 'Permissão revogada',
      USUARIO_DESATIVADO: 'Desativado',
      USUARIO_REATIVADO: 'Reativado',
      PAPEL_DE_ADMIN_DADO: 'Papel de admin dado',
      PAPEL_DE_ADMIN_REMOVIDO: 'Papel de admin retirado',
      ADMIN_CRIADO_POR_COMANDO: 'Admin criado no servidor',
      CONVITE_GERADO: 'Convite gerado',
      CONVITE_REVOGADO: 'Convite revogado',
      SESSAO_DO_APLICATIVO_ABERTA: 'Entrou no aplicativo',
      SESSAO_DO_APLICATIVO_ENCERRADA: 'Saiu do aplicativo',
      CONVITE_USADO: 'Convite usado',
      CADASTRO_CONCLUIDO: 'Cadastro concluído',
      VERIFICACAO_REENVIADA: 'Link de verificação reenviado',
      CADASTRO_DESCARTADO: 'Cadastro sem verificação excluído',
      SENHA_REDEFINIDA: 'Senha redefinida',
      TELEFONE_ALTERADO: 'Telefone alterado',
      NOME_CORRIGIDO: 'Nome corrigido',
      TROCA_DE_EMAIL_PEDIDA: 'Troca de e-mail pedida',
      TROCA_DE_EMAIL_PELO_SERVIDOR: 'Troca de e-mail pedida no servidor',
      EMAIL_ALTERADO: 'E-mail alterado',
      CONTA_ANONIMIZADA: 'Conta anonimizada',
      ANONIMIZACAO_REAPLICADA: 'Anonimização refeita ao restaurar uma cópia',
      PERFIL_CONSULTADO: 'Perfil consultado',
    } as Record<string, string>,
  },
} as const

// Erro só nos dados do aparelho é defeito do app: o usuário não tem o que corrigir.
function soNoAparelho(erro: ErroDaApi): boolean {
  if (typeof erro.detalhes !== 'object' || erro.detalhes === null) return false
  const campos = Object.keys(erro.detalhes)
  return campos.length > 0 && campos.every((campo) => campo === 'aparelho')
}

export function mensagemDoErro(erro: unknown, sobrepor?: Record<string, string>): string {
  if (erro instanceof ErroDeConfirmacaoForte) return erro.message
  if (!(erro instanceof ErroDaApi)) return ALGO_DEU_ERRADO
  if (erro.codigo === 'VALIDATION_ERROR' && soNoAparelho(erro)) return ALGO_DEU_ERRADO
  return (
    sobrepor?.[erro.codigo] ??
    mensagemDeItemEmUso(erro) ??
    MENSAGENS_POR_CODIGO[erro.codigo] ??
    erro.message
  )
}

// Com código próprio, `details` nem sempre fala de campos (CARGO_EM_USO traz uma contagem): só uma lista de
// textos é o motivo de um campo.
function listaDeTextos(valor: unknown): boolean {
  return Array.isArray(valor) && valor.length > 0 && valor.every((item) => typeof item === 'string')
}

/** Os motivos por campo, já como lista de textos, de um VALIDATION_ERROR ou de um código que diz o campo. */
export function errosPorCampo(erro: unknown): Record<string, string[]> {
  if (!(erro instanceof ErroDaApi)) return {}
  if (typeof erro.detalhes !== 'object' || erro.detalhes === null) return {}
  const campos: Record<string, string[]> = {}
  for (const [campo, valor] of Object.entries(erro.detalhes as Record<string, unknown>)) {
    if (erro.codigo !== 'VALIDATION_ERROR' && !listaDeTextos(valor)) continue
    const itens = Array.isArray(valor) ? valor : [valor]
    campos[campo] = itens.map((item) =>
      typeof item === 'object' && item !== null && 'message' in item
        ? String((item as { message: unknown }).message)
        : String(item),
    )
  }
  return campos
}
