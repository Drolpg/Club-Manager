// O telefone pode ficar vazio no cadastro e no perfil, e quem já informou pode apagar (RF-004, RF-143).
import { act, fireEvent, screen, within } from '@testing-library/react-native'

import { apiFalsa, erroDaApi, json, respostaDeLogin, semConteudo, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { googleFalso } from '@/test/googleFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { dadosDoPerfil, perfil, PERFIL } from '@/test/painelFalso'
import {
  abrirAvisoDoPerfil,
  abrirMais,
  apiDaAdministracao,
  idDoUsuario,
  listaDeUsuarios,
  rotaDoPerfilDe,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const CADASTRO = 'POST /api/v1/acesso/app/cadastros/'
const CADASTRO_GOOGLE = 'POST /api/v1/acesso/app/cadastros/google/'
const TROCA = 'POST /api/v1/acesso/telefone/'
const DICA = 'Opcional. Com DDD, de 8 a 15 dígitos.'
const NAO_INFORMADO = 'Não informado'
const NUMERO = '11988887777'
const ID = idDoUsuario(1)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  jest.clearAllMocks()
  googleFalso.disponivel.mockResolvedValue(true)
  googleFalso.desfazer.mockResolvedValue(undefined)
  googleFalso.entrar.mockResolvedValue({ tipo: 'credencial', credencial: 'credencial', nome: 'Carla' })
})

afterEach(() => {
  jest.restoreAllMocks()
})

const tocar = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

// A linha mostra o rótulo e o valor juntos: o "Não informado" conferido é o do telefone.
const linhaDoTelefone = () => within(screen.getByText('Telefone').parent!)

describe('no cadastro', () => {
  async function abrirCadastro(extra: Record<string, Responder>) {
    const api = apiFalsa({
      'GET /api/v1/marca/': marcaDoClube(),
      'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: 'web-client-id.apps' }),
      'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 0 }),
      'POST /api/v1/acesso/app/convites/consultar/': semConteudo,
      ...extra,
    })
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
    const link = 'https://clube.exemplo.org/convite/abc123'
    await fireEvent.changeText(await screen.findByLabelText('Link'), link)
    await tocar('Continuar')
    await screen.findByRole('button', { name: 'Cadastrar' })
    return api
  }

  it('a dica diz que é opcional e o formato, também ao leitor de tela', async () => {
    await abrirCadastro({})
    expect(screen.getByText(DICA)).toBeOnTheScreen()
    expect(screen.getByLabelText('Telefone').props.accessibilityHint).toBe(DICA)
  })

  it('com senha e sem telefone, envia o campo vazio e segue para a verificação', async () => {
    const api = await abrirCadastro({ [CADASTRO]: () => json(201, { situacao: 'AGUARDANDO_VERIFICACAO' }) })
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Carla Convidada')
    await fireEvent.changeText(screen.getByLabelText('Nome de usuário'), 'carla')
    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'carla@example.org')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-forte-123')
    await tocar('Cadastrar')
    expect(await screen.findByRole('header', { name: 'Verifique seu e-mail' })).toBeOnTheScreen()
    expect(api.pedidos.find(({ rota }) => rota === CADASTRO)?.corpo).toMatchObject({ telefone: '' })
  })

  it('pelo Google e sem telefone, a dica continua, o campo vai vazio e o app abre', async () => {
    const api = await abrirCadastro({ [CADASTRO_GOOGLE]: respostaDeLogin() })
    await fireEvent.press(await screen.findByRole('button', { name: 'Continuar com o Google' }))
    await screen.findByTestId('cadastro-google-confirmada')
    expect(screen.getByText(DICA)).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Nome de usuário'), 'carla')
    await tocar('Cadastrar')
    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    expect(api.pedidos.find(({ rota }) => rota === CADASTRO_GOOGLE)?.corpo).toMatchObject({ telefone: '' })
  })
})

describe('no próprio perfil, em "Mais"', () => {
  beforeEach(() => guardado.set('cm.token', 'cma_guardado'))

  async function abrir(telefone: string, extra: Record<string, Responder> = {}) {
    const api = apiDaAdministracao([], {
      [PERFIL]: () => json(200, perfil({ dados: dadosDoPerfil({ telefone }) })),
      ...extra,
    })
    await abrirMais(api)
    await screen.findByRole('button', { name: 'Trocar telefone' })
    return api
  }

  it('sem número, mostra "Não informado", e a edição abre vazia com a dica', async () => {
    await abrir('')
    expect(await screen.findByText(NAO_INFORMADO)).toBeOnTheScreen()
    expect(linhaDoTelefone().getByText(NAO_INFORMADO)).toBeOnTheScreen()
    await tocar('Trocar telefone')
    expect(screen.getByLabelText('Telefone')).toHaveDisplayValue('')
    expect(screen.getByText(DICA)).toBeOnTheScreen()
  })

  it('quem já informou apaga o número, e a tela passa a mostrar "Não informado"', async () => {
    const api = await abrir(NUMERO, { [TROCA]: () => json(200, { telefone: '' }) })
    await screen.findByText(NUMERO)
    expect(screen.queryByText(NAO_INFORMADO)).toBeNull()
    await tocar('Trocar telefone')
    await fireEvent.changeText(screen.getByLabelText('Telefone'), '')
    await tocar('Salvar telefone')
    expect(await screen.findByText('Telefone atualizado.')).toBeOnTheScreen()
    expect(linhaDoTelefone().getByText(NAO_INFORMADO)).toBeOnTheScreen()
    expect(screen.queryByText(NUMERO)).toBeNull()
    expect(api.pedidos.find(({ rota }) => rota === TROCA)?.corpo).toEqual({ telefone: '' })
  })

  it('enquanto o perfil não chega, não diz "Não informado"', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const pendente = () => new Promise<Response>((resolver) => (responder = resolver))
    await abrir('', { [PERFIL]: pendente })
    expect(screen.queryByText(NAO_INFORMADO)).toBeNull()
    await act(async () => responder(json(200, perfil({ dados: dadosDoPerfil({ telefone: '' }) }))))
    expect(await screen.findByText(NAO_INFORMADO)).toBeOnTheScreen()
  })

  it('sem o número atual, a edição vazia não é enviada: apagaria o que não foi visto', async () => {
    await abrir('', { [PERFIL]: erroDaApi(500, 'ERRO') })
    await screen.findByTestId('mais-telefone-tentar-de-novo')
    await tocar('Trocar telefone')
    expect(screen.getByRole('button', { name: 'Salvar telefone' })).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Telefone'), '   ')
    expect(screen.getByRole('button', { name: 'Salvar telefone' })).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Telefone'), NUMERO)
    expect(screen.getByRole('button', { name: 'Salvar telefone' })).toBeEnabled()
  })
})

it('no perfil de outra pessoa sem telefone, mostra "Não informado"', async () => {
  guardado.set('cm.token', 'cma_guardado')
  const api = apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
    [rotaDoPerfilDe(ID)]: () => json(200, perfil({ dados: dadosDoPerfil({ id: ID, telefone: '' }) })),
  })
  await abrirAvisoDoPerfil(api, ID)
  await tocar('Ver perfil')
  expect(await screen.findByText(NAO_INFORMADO)).toBeOnTheScreen()
  expect(linhaDoTelefone().getByText(NAO_INFORMADO)).toBeOnTheScreen()
})
