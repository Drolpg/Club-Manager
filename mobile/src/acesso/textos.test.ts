import { ErroDaApi } from '@/api/erros'
import { mensagemDoErro, TEXTOS } from '@/textos'

// Os literais esperados ficam escritos aqui. Conferi-los contra o catálogo da especificação é parte da
// revisão.
describe('textos do acesso pelo app', () => {
  it.each([
    ['tenhoUmConvite', 'Tenho um convite ou um link'],
    ['abrirLinkTitulo', 'Abrir um link'],
    ['abrirLinkAjuda', 'Recebeu um convite ou um e-mail do Club Manager? Copie o link e cole aqui.'],
    ['campoLink', 'Link'],
    ['continuar', 'Continuar'],
    ['linkNaoReconhecido', 'Não reconhecemos este link. Cole o link inteiro do convite ou do e-mail.'],
    ['cadastroTitulo', 'Cadastro'],
    ['verificacaoTitulo', 'Verificação'],
    ['novaSenhaTitulo', 'Nova senha'],
    ['conferindoConvite', 'Conferindo o convite…'],
    ['conviteInvalido', 'Convite inválido ou expirado.'],
    ['conviteInvalidoAjuda', 'Peça outro convite ao administrador do clube.'],
    ['campoTelefone', 'Telefone'],
    ['cadastrar', 'Cadastrar'],
    ['avisoPrivacidadeTitulo', 'Seus dados no Club Manager'],
    ['verifiqueTitulo', 'Verifique seu e-mail'],
    ['voltarAEntrada', 'Voltar à entrada'],
    ['continuarComGoogle', 'Continuar com o Google'],
    ['contaGoogleConfirmada', 'Conta Google confirmada. Complete os dados abaixo.'],
    ['irParaEntrada', 'Ir para a entrada'],
    ['reenviarLinkDeVerificacao', 'Reenviar o link de verificação'],
    [
      'reenvioFeito',
      'Se este usuário ainda precisa verificar o e-mail, enviamos outro link para o endereço cadastrado.',
    ],
    ['colarLinkDeVerificacao', 'Colar o link de verificação'],
    ['reenviarLink', 'Reenviar o link'],
    ['verificando', 'Verificando…'],
    ['emailVerificado', 'E-mail verificado. Seu cadastro está concluído.'],
    ['linkInvalido', 'Este link é inválido ou venceu.'],
    ['tenteEntrar', 'Tente entrar: a tela oferece o reenvio do link.'],
    ['esqueciASenha', 'Esqueci a senha'],
    ['recuperarTitulo', 'Recuperar a senha'],
    ['enviarInstrucoes', 'Enviar instruções'],
    [
      'recuperacaoFeita',
      'Se houver um usuário com esse e-mail, enviamos as instruções para redefinir a senha.',
    ],
    ['colarLinkRecebido', 'Colar o link recebido'],
    ['campoNovaSenha', 'Nova senha'],
    ['trocarASenha', 'Trocar a senha'],
    ['senhaTrocada', 'Senha trocada. As sessões abertas foram encerradas.'],
    ['trocarTelefone', 'Trocar telefone'],
    ['salvarTelefone', 'Salvar telefone'],
    ['telefoneAtualizado', 'Telefone atualizado.'],
  ] as const)('%s tem o texto do catálogo', (chave, texto) => {
    expect(TEXTOS[chave]).toBe(texto)
  })

  it.each([
    ['CONVITE_INVALIDO', 'Convite inválido ou expirado.'],
    ['NOME_DE_USUARIO_EM_USO', 'Este nome de usuário já está em uso.'],
    ['EMAIL_EM_USO', 'Este e-mail já está em uso.'],
    ['CONTA_JA_EXISTE', 'Já existe um usuário com este e-mail. Entre com ele.'],
    ['LINK_INVALIDO', 'Este link é inválido ou venceu.'],
  ])('%s mostra o texto do site', (codigo, texto) => {
    expect(mensagemDoErro(new ErroDaApi(400, codigo, 'mensagem da API'))).toBe(texto)
  })

  it('"Verifique seu e-mail" mostra o e-mail informado', () => {
    expect(TEXTOS.enviamosUmLink('carla@example.org')).toBe(
      'Enviamos um link para carla@example.org. Abra-o em até 24 horas para concluir o cadastro.',
    )
  })

  // O aviso do site, palavra por palavra, inclusive "diretores" e "diretoria" (RN-003).
  it('o aviso de privacidade tem os oito parágrafos do site', () => {
    expect(TEXTOS.avisoPrivacidade).toEqual([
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
    ])
  })
})
