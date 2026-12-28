import { fireEvent, screen } from '@testing-library/react-native'

import { apiFalsa, json, semConteudo, sessaoAtual, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { googleFalso } from '@/test/googleFalso'
import { marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '0.1.0' } } }))

function rotas(extra: Record<string, Responder> = {}) {
  return {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: 'web-client-id.apps' }),
    'POST /api/v1/acesso/app/convites/consultar/': semConteudo,
    'POST /api/v1/acesso/app/cadastros/': () => json(201, { situacao: 'AGUARDANDO_VERIFICACAO' }),
    'POST /api/v1/acesso/app/verificacoes/': semConteudo,
    'POST /api/v1/acesso/app/senhas/recuperar/': semConteudo,
    ...extra,
  }
}

beforeEach(() => {
  limparArmazenamento()
  jest.clearAllMocks()
  googleFalso.disponivel.mockResolvedValue(true)
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirLink() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
  await screen.findByRole('header', { name: 'Abrir um link' })
}

async function colar(link: string) {
  await abrirLink()
  await fireEvent.changeText(screen.getByLabelText('Link'), link)
  await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
}

// Todo tocável da tela é um botão com rótulo para o leitor de tela: os esperados e nenhum outro.
function conferirBotoes(rotulos: string[]) {
  for (const rotulo of rotulos) expect(screen.getByRole('button', { name: rotulo })).toBeOnTheScreen()
  expect(screen.getAllByRole('button')).toHaveLength(rotulos.length)
}

async function conferirSenha(rotulo: string) {
  expect(screen.getByLabelText(rotulo)).toHaveProp('secureTextEntry', true)
  expect(screen.getByLabelText(rotulo)).toHaveProp('autoComplete', 'new-password')
  await fireEvent.press(screen.getByRole('button', { name: 'Mostrar senha' }))
  expect(screen.getByLabelText(rotulo)).toHaveProp('secureTextEntry', false)
  await fireEvent.press(screen.getByRole('button', { name: 'Ocultar senha' }))
  expect(screen.getByLabelText(rotulo)).toHaveProp('secureTextEntry', true)
}

describe('campos e rótulos do acesso pelo app', () => {
  it('o campo do link não tem correção, sugestão nem preenchimento automático', async () => {
    await abrirApp(apiFalsa(rotas()))
    await abrirLink()
    const campo = screen.getByLabelText('Link')
    expect(campo).toHaveProp('autoCorrect', false)
    expect(campo).toHaveProp('autoCapitalize', 'none')
    expect(campo).toHaveProp('autoComplete', 'off')
    expect(campo).toHaveProp('importantForAutofill', 'no')
    expect(campo).toHaveProp('keyboardType', 'visible-password')
    expect(campo).not.toHaveProp('secureTextEntry', true)
    conferirBotoes(['Continuar', 'Voltar'])
  })

  it('a entrada ganha os botões novos, com rótulo', async () => {
    await abrirApp(apiFalsa(rotas()))
    await screen.findByRole('button', { name: 'Entrar com o Google' })
    conferirBotoes([
      'Mostrar senha',
      'Entrar',
      'Entrar com o Google',
      'Esqueci a senha',
      'Tenho um convite ou um link',
    ])
  })

  it('o cadastro: senha escondida com "Mostrar senha", campos com o preenchimento certo', async () => {
    await abrirApp(apiFalsa(rotas()))
    await colar('https://clube.exemplo.org/convite/abc123')
    await screen.findByRole('button', { name: 'Cadastrar' })
    await screen.findByRole('button', { name: 'Continuar com o Google' })
    expect(screen.getByLabelText('Nome')).toHaveProp('autoComplete', 'name')
    expect(screen.getByLabelText('Nome de usuário')).toHaveProp('autoComplete', 'username-new')
    expect(screen.getByLabelText('Telefone')).toHaveProp('autoComplete', 'tel')
    expect(screen.getByLabelText('Telefone')).toHaveProp('keyboardType', 'phone-pad')
    expect(screen.getByLabelText('E-mail')).toHaveProp('autoComplete', 'email')
    expect(screen.getByLabelText('E-mail')).toHaveProp('keyboardType', 'email-address')
    conferirBotoes([
      'Ver a privacidade no site',
      'Continuar com o Google',
      'Mostrar senha',
      'Cadastrar',
      'Voltar',
    ])
    await conferirSenha('Senha')
  })

  it('"Verifique seu e-mail" e a verificação têm botões com rótulo', async () => {
    await abrirApp(apiFalsa(rotas()))
    await colar('https://clube.exemplo.org/convite/abc123')
    await fireEvent.changeText(await screen.findByLabelText('Nome'), 'Carla')
    await fireEvent.changeText(screen.getByLabelText('Nome de usuário'), 'carla')
    await fireEvent.changeText(screen.getByLabelText('Telefone'), '11988887777')
    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'carla@example.org')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-forte-123')
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
    await screen.findByRole('header', { name: 'Verifique seu e-mail' })
    conferirBotoes(['Colar o link de verificação', 'Reenviar o link', 'Voltar à entrada'])
    await fireEvent.press(screen.getByRole('button', { name: 'Colar o link de verificação' }))
    const verificacao = 'https://clube.exemplo.org/verificar/abc'
    await fireEvent.changeText(await screen.findByLabelText('Link'), verificacao)
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
    await screen.findByText('E-mail verificado. Seu cadastro está concluído.')
    conferirBotoes(['Entrar'])
  })

  it('a recuperação e a nova senha: e-mail com o teclado certo, senha nova escondida', async () => {
    await abrirApp(apiFalsa(rotas()))
    await fireEvent.press(await screen.findByRole('button', { name: 'Esqueci a senha' }))
    await screen.findByRole('header', { name: 'Recuperar a senha' })
    expect(screen.getByLabelText('E-mail')).toHaveProp('keyboardType', 'email-address')
    conferirBotoes(['Enviar instruções', 'Voltar'])
    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'ana@example.org')
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar instruções' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Colar o link recebido' }))
    const redefinicao = 'https://clube.exemplo.org/redefinir-senha/abc'
    await fireEvent.changeText(await screen.findByLabelText('Link'), redefinicao)
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
    await screen.findByRole('header', { name: 'Nova senha' })
    conferirBotoes(['Mostrar senha', 'Trocar a senha'])
    await conferirSenha('Nova senha')
  })

  it('o telefone em "Mais" tem botões com rótulo e o teclado de telefone', async () => {
    guardado.set('cm.token', 'cma_guardado')
    await abrirApp(
      apiFalsa(
        rotas({
          'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
          'GET /api/v1/relatorios/perfil/': () => json(500, {}),
        }),
      ),
    )
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
    await screen.findByText('Algo deu errado. Tente de novo.')
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar telefone' }))
    expect(screen.getByLabelText('Telefone')).toHaveProp('keyboardType', 'phone-pad')
    expect(screen.getByLabelText('Telefone')).toHaveProp('autoComplete', 'tel')
    expect(screen.getByRole('button', { name: 'Salvar telefone' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen()
  })
})
