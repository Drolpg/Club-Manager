import { ErroDaApi } from '@/api/erros'

import { errosPorCampo, mensagemDoErro, TEXTOS } from './textos'

// Os literais esperados ficam escritos aqui. Conferi-los contra o catálogo da especificação é parte da
// revisão.
describe('catálogo de textos', () => {
  it.each([
    ['CREDENCIAIS_INVALIDAS', 'Usuário ou senha inválidos.'],
    ['EMAIL_NAO_VERIFICADO', 'Falta verificar o seu e-mail para entrar.'],
    ['MUITAS_TENTATIVAS', 'Muitas tentativas. Espere alguns minutos e tente de novo.'],
    ['GOOGLE_INVALIDO', 'Não foi possível confirmar a sua conta Google.'],
    ['ACESSO_SO_POR_CONVITE', 'O acesso é só por convite. Peça um ao administrador.'],
    ['NOT_AUTHENTICATED', 'Sua sessão terminou. Entre de novo.'],
    ['NETWORK_ERROR', 'Não foi possível falar com o servidor. Confira a sua conexão.'],
    [
      'ENVIO_SEM_RESPOSTA',
      'O servidor não respondeu. Pode tentar de novo: se o envio já tiver sido gravado, ele não se repete.',
    ],
  ])('%s mostra o texto do catálogo', (codigo, texto) => {
    expect(mensagemDoErro(new ErroDaApi(400, codigo, 'mensagem da API'))).toBe(texto)
  })

  it('erro de campo da entrada pede para conferir os campos', () => {
    const erro = new ErroDaApi(400, 'VALIDATION_ERROR', 'x', { senha: ['Este campo é obrigatório.'] })
    expect(mensagemDoErro(erro)).toBe('Confira os campos destacados.')
  })

  it('erro só nos dados do aparelho é defeito do app, não do usuário', () => {
    const erro = new ErroDaApi(400, 'VALIDATION_ERROR', 'x', { aparelho: { modelo: ['Inválido.'] } })
    expect(mensagemDoErro(erro)).toBe('Algo deu errado. Tente de novo.')
  })

  it('outro código com envelope mostra a mensagem da API', () => {
    expect(mensagemDoErro(new ErroDaApi(409, 'OUTRO_CODIGO', 'Mensagem da API.'))).toBe('Mensagem da API.')
  })

  it('resposta inesperada e erro que não é da API mostram o texto genérico', () => {
    const generico = 'Algo deu errado. Tente de novo.'
    expect(mensagemDoErro(new ErroDaApi(502, 'UNEXPECTED_RESPONSE', 'x'))).toBe(generico)
    expect(mensagemDoErro(new Error('qualquer'))).toBe(generico)
  })

  it('lê os motivos por campo do erro de validação', () => {
    const erro = new ErroDaApi(400, 'VALIDATION_ERROR', 'x', {
      identificador: ['Este campo é obrigatório.'],
      senha: [{ message: 'Muito longa.' }],
    })
    expect(errosPorCampo(erro)).toEqual({
      identificador: ['Este campo é obrigatório.'],
      senha: ['Muito longa.'],
    })
    expect(errosPorCampo(new ErroDaApi(401, 'CREDENCIAIS_INVALIDAS', 'x'))).toEqual({})
    expect(errosPorCampo(new ErroDaApi(400, 'VALIDATION_ERROR', 'x', null))).toEqual({})
  })

  it('tem os textos das telas como no catálogo', () => {
    expect(TEXTOS.googleIndisponivel).toBe('Não foi possível usar o Google neste aparelho.')
    expect(TEXTOS.faixaSemConexao).toBe(
      'Sem conexão. Você vê o que já foi carregado; as ações voltam com a conexão.',
    )
    expect(TEXTOS.semConexaoTitulo).toBe('Sem conexão')
    expect(TEXTOS.semConexaoTexto).toBe('Não foi possível falar com o servidor. Confira a sua conexão.')
    expect(TEXTOS.tentarDeNovo).toBe('Tentar de novo')
    expect(TEXTOS.configuracaoInvalidaTitulo).toBe('Configuração inválida')
    expect(TEXTOS.configuracaoInvalidaTexto).toBe(
      'Este aplicativo não está configurado para um servidor seguro.',
    )
    expect(TEXTOS.carregando).toBe('Carregando')
    expect(TEXTOS.nomePadraoDoClube).toBe('Club Manager')
    expect(TEXTOS.acessoSoPorConvite).toBe('Acesso só por convite.')
    expect(TEXTOS.entrarTitulo).toBe('Entrar')
    expect(TEXTOS.entrarSubtitulo).toBe('Use seu nome de usuário ou e-mail cadastrado.')
    expect(TEXTOS.campoIdentificador).toBe('Nome de usuário ou e-mail')
    expect(TEXTOS.campoSenha).toBe('Senha')
    expect(TEXTOS.botaoEntrar).toBe('Entrar')
    expect(TEXTOS.botaoGoogle).toBe('Entrar com o Google')
    expect(TEXTOS.divisor).toBe('ou')
    expect(TEXTOS.abaInicio).toBe('Início')
    expect(TEXTOS.abaMais).toBe('Mais')
    expect(TEXTOS.saudacao('Ana')).toBe('Olá, Ana.')
    expect(TEXTOS.secaoConta).toBe('Conta')
    expect(TEXTOS.secaoTema).toBe('Tema')
    expect(TEXTOS.secaoSobre).toBe('Sobre')
    expect(TEXTOS.rotuloNome).toBe('Nome')
    expect(TEXTOS.rotuloNomeDeUsuario).toBe('Nome de usuário')
    expect(TEXTOS.rotuloEmail).toBe('E-mail')
    expect(TEXTOS.temas).toEqual({ claro: 'Claro', escuro: 'Escuro', neutro: 'Neutro' })
    expect(TEXTOS.padraoDoClube).toBe('padrão do clube')
    expect(TEXTOS.versao('0.1.0')).toBe('Versão 0.1.0')
    expect(TEXTOS.botaoSair).toBe('Sair')
    expect(TEXTOS.confirmarSaidaTitulo).toBe('Sair do app?')
    expect(TEXTOS.confirmarSaidaTexto).toBe('Você vai precisar entrar de novo neste aparelho.')
    expect(TEXTOS.cancelar).toBe('Cancelar')
    expect(TEXTOS.confirmarSair).toBe('Sair')
    expect(TEXTOS.escudoDoClube).toBe('Escudo do clube')
    expect(TEXTOS.mostrarSenha).toBe('Mostrar senha')
    expect(TEXTOS.ocultarSenha).toBe('Ocultar senha')
  })
})
