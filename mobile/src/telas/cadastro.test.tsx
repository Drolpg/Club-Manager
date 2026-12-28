import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { apiFalsa, erroDaApi, json, semConteudo, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

const CONSULTA = 'POST /api/v1/acesso/app/convites/consultar/'
const CADASTRO = 'POST /api/v1/acesso/app/cadastros/'
const CONVITE_INVALIDO = 'Convite inválido ou expirado.'
const PECA_OUTRO = 'Peça outro convite ao administrador do clube.'
const SEM_SERVIDOR = 'Não foi possível falar com o servidor. Confira a sua conexão.'
const MUITAS = 'Muitas tentativas. Espere alguns minutos e tente de novo.'
const GENERICO = 'Algo deu errado. Tente de novo.'
// O aviso do site, palavra por palavra.
const AVISO = [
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
  'Depois que a conta for desativada, e sem nada seu em andamento, você pode pedir ao administrador ' +
    'que ela seja anonimizada. Saem do cadastro o seu nome, o nome de usuário, o e-mail, o telefone e ' +
    'o modelo dos aparelhos. Os registros financeiros e as decisões continuam, sem o seu nome. O que ' +
    'alguém escreveu ou anexou, como um comprovante, fica como está e ainda pode citar você. As ' +
    'cópias de segurança já feitas guardam os dados até vencerem.',
  'Para ver seus dados, pedir uma correção ou pedir a anonimização, fale com o administrador do ' +
    'clube.',
]
const CADASTRO_ACEITO = () => json(201, { situacao: 'AGUARDANDO_VERIFICACAO' })
const DADOS = {
  nome: 'Carla Convidada',
  nome_de_usuario: 'carla',
  telefone: '(11) 98888-7777',
  email: 'carla@example.org',
  senha: 'senha-forte-123',
}

function rotas(extra: Record<string, Responder> = {}) {
  return {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    [CONSULTA]: semConteudo,
    ...extra,
  }
}

beforeEach(limparArmazenamento)

afterEach(() => {
  jest.restoreAllMocks()
})

async function colarConvite(token = 'abc123') {
  await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
  const link = `https://clube.exemplo.org/convite/${token}`
  await fireEvent.changeText(await screen.findByLabelText('Link'), link)
  await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
}

async function abrirCadastro(api: ReturnType<typeof apiFalsa>) {
  await abrirApp(api)
  await colarConvite()
  await screen.findByRole('button', { name: 'Cadastrar' })
}

async function preencher(dados = DADOS) {
  await fireEvent.changeText(screen.getByLabelText('Nome'), dados.nome)
  await fireEvent.changeText(screen.getByLabelText('Nome de usuário'), dados.nome_de_usuario)
  await fireEvent.changeText(screen.getByLabelText('Telefone'), dados.telefone)
  await fireEvent.changeText(screen.getByLabelText('E-mail'), dados.email)
  await fireEvent.changeText(screen.getByLabelText('Senha'), dados.senha)
}

// Os motivos de um campo ficam no mesmo grupo do campo.
function grupoDoCampo(rotulo: string) {
  return within(screen.getByLabelText(rotulo).parent!.parent!)
}

function pedidosA(api: ReturnType<typeof apiFalsa>, rota: string) {
  return api.pedidos.filter((pedido) => pedido.rota === rota)
}

describe('convite e cadastro com senha', () => {
  it('consulta o convite sem o token de acesso e mostra o aviso e os cinco campos, sem CPF', async () => {
    const api = apiFalsa(rotas())
    await abrirCadastro(api)
    expect(pedidosA(api, CONSULTA)).toEqual([
      { rota: CONSULTA, autorizacao: null, corpo: { token: 'abc123' } },
    ])
    expect(screen.getByRole('header', { name: 'Cadastro' })).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Seus dados no Club Manager' })).toBeOnTheScreen()
    for (const paragrafo of AVISO) expect(screen.getByText(paragrafo)).toBeOnTheScreen()
    for (const rotulo of ['Nome', 'Nome de usuário', 'Telefone', 'E-mail', 'Senha']) {
      expect(screen.getByLabelText(rotulo)).toBeOnTheScreen()
    }
    expect(screen.queryByLabelText(/CPF/i)).toBeNull()
    expect(screen.queryByText(/CPF/i)).toBeNull()
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen()
  })

  it('mostra "Conferindo o convite…" enquanto a consulta não responde', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const pendente = () => new Promise<Response>((resolver) => (responder = resolver))
    await abrirApp(apiFalsa(rotas({ [CONSULTA]: pendente })))
    await colarConvite()
    expect(await screen.findByText('Conferindo o convite…')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Cadastrar' })).toBeNull()
    await act(async () => responder(new Response(null, { status: 204 })))
    expect(await screen.findByRole('button', { name: 'Cadastrar' })).toBeOnTheScreen()
  })

  it.each([
    ['convite inválido', erroDaApi(404, 'CONVITE_INVALIDO')],
    ['token recusado pelo formato', erroDaApi(400, 'VALIDATION_ERROR', 'x', { token: ['Muito longo.'] })],
  ])('%s: as duas frases, sem formulário, e o token descartado', async (_caso, resposta) => {
    const api = apiFalsa(rotas({ [CONSULTA]: resposta }))
    await abrirApp(api)
    await colarConvite()
    expect(await screen.findByText(CONVITE_INVALIDO)).toBeOnTheScreen()
    expect(screen.getByText(PECA_OUTRO)).toBeOnTheScreen()
    expect(screen.queryByLabelText('Nome')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cadastrar' })).toBeNull()
    await act(async () => router.push('/cadastro'))
    await waitFor(() => expect(screen).toHavePathname('/abrir-link'))
    expect(pedidosA(api, CONSULTA)).toHaveLength(1)
  })

  it('cadastro aceito leva o token e os cinco campos e mostra "Verifique seu e-mail"', async () => {
    const api = apiFalsa(rotas({ [CADASTRO]: CADASTRO_ACEITO }))
    await abrirCadastro(api)
    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await screen.findByRole('header', { name: 'Verifique seu e-mail' })).toBeOnTheScreen()
    const frase = 'Enviamos um link para carla@example.org. Abra-o em até 24 horas para concluir o cadastro.'
    expect(screen.getByText(frase)).toBeOnTheScreen()
    expect(screen).toHavePathname('/verifique-o-email')
    expect(pedidosA(api, CADASTRO)).toEqual([
      { rota: CADASTRO, autorizacao: null, corpo: { token: 'abc123', ...DADOS } },
    ])
    // O token do convite foi descartado: a tela do cadastro não abre mais sem colar o link de novo.
    await act(async () => router.push('/cadastro'))
    await waitFor(() => expect(screen).toHavePathname('/abrir-link'))
  })

  it('a senha sai da tela antes de a resposta chegar', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const pendente = () => new Promise<Response>((resolver) => (responder = resolver))
    await abrirCadastro(apiFalsa(rotas({ [CADASTRO]: pendente })))
    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
    await waitFor(() => expect(screen.getByLabelText('Senha')).toHaveDisplayValue(''))
    expect(screen.getByRole('button', { name: 'Cadastrar' })).toBeDisabled()
    await act(async () => responder(CADASTRO_ACEITO()))
    expect(await screen.findByRole('header', { name: 'Verifique seu e-mail' })).toBeOnTheScreen()
  })

  it.each([
    ['NOME_DE_USUARIO_EM_USO', 'Nome de usuário', 'Este nome de usuário já está em uso.'],
    ['EMAIL_EM_USO', 'E-mail', 'Este e-mail já está em uso.'],
  ])('%s mostra o texto no campo, mantém os outros e limpa a senha', async (codigo, rotulo, texto) => {
    const api = apiFalsa(rotas({ [CADASTRO]: erroDaApi(409, codigo) }))
    await abrirCadastro(api)
    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await grupoDoCampo(rotulo).findByText(texto)).toBeOnTheScreen()
    expect(screen.getAllByText(texto)).toHaveLength(1)
    expect(screen.getByLabelText('Nome')).toHaveDisplayValue(DADOS.nome)
    expect(screen.getByLabelText('Nome de usuário')).toHaveDisplayValue(DADOS.nome_de_usuario)
    expect(screen.getByLabelText('Telefone')).toHaveDisplayValue(DADOS.telefone)
    expect(screen.getByLabelText('E-mail')).toHaveDisplayValue(DADOS.email)
    expect(screen.getByLabelText('Senha')).toHaveDisplayValue('')
    // O convite continua: nova tentativa com o mesmo token.
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'outra-senha-forte')
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
    await waitFor(() => expect(pedidosA(api, CADASTRO)).toHaveLength(2))
    expect(pedidosA(api, CADASTRO)[1]?.corpo).toMatchObject({ token: 'abc123' })
  })

  it('senha fraca: "Confira os campos destacados.", o motivo na senha, a senha limpa', async () => {
    const motivo = 'Esta senha é muito comum.'
    const erro = erroDaApi(400, 'VALIDATION_ERROR', 'x', { senha: [motivo] })
    await abrirCadastro(apiFalsa(rotas({ [CADASTRO]: erro })))
    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await screen.findByText('Confira os campos destacados.')).toBeOnTheScreen()
    expect(grupoDoCampo('Senha').getByText(motivo)).toBeOnTheScreen()
    expect(screen.getByLabelText('Senha')).toHaveDisplayValue('')
    expect(screen.getByLabelText('E-mail')).toHaveDisplayValue(DADOS.email)
  })

  it.each([
    ['convite que deixou de valer', erroDaApi(404, 'CONVITE_INVALIDO')],
    ['token recusado pelo formato', erroDaApi(400, 'VALIDATION_ERROR', 'x', { token: ['Muito longo.'] })],
  ])('%s no envio volta ao convite inválido, sem formulário', async (_caso, resposta) => {
    await abrirCadastro(apiFalsa(rotas({ [CADASTRO]: resposta })))
    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await screen.findByText(CONVITE_INVALIDO)).toBeOnTheScreen()
    expect(screen.getByText(PECA_OUTRO)).toBeOnTheScreen()
    expect(screen.queryByLabelText('Nome')).toBeNull()
  })

  it.each([
    [erroDaApi(429, 'MUITAS_TENTATIVAS'), MUITAS],
    [() => new Response('falhou', { status: 500 }), GENERICO],
  ])('erro no envio mostra o texto do catálogo e mantém o formulário (%#)', async (resposta, texto) => {
    await abrirCadastro(apiFalsa(rotas({ [CADASTRO]: resposta })))
    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.getByLabelText('Nome')).toHaveDisplayValue(DADOS.nome)
  })

  it('sem rede, a consulta espera com a faixa e sai quando a rede volta', async () => {
    const api = apiFalsa(rotas())
    await abrirApp(api)
    await screen.findByRole('button', { name: 'Tenho um convite ou um link' })
    await act(async () => definirRede(false))
    await colarConvite()
    expect(await screen.findByText('Conferindo o convite…')).toBeOnTheScreen()
    expect(screen.getByText(/^Sem conexão\./)).toBeOnTheScreen()
    expect(pedidosA(api, CONSULTA)).toHaveLength(0)
    await act(async () => definirRede(true))
    expect(await screen.findByRole('button', { name: 'Cadastrar' })).toBeOnTheScreen()
    expect(pedidosA(api, CONSULTA)).toHaveLength(1)
  })

  it('sem rede, "Cadastrar" fica bloqueado e o que foi digitado continua', async () => {
    await abrirCadastro(apiFalsa(rotas()))
    await preencher()
    await act(async () => definirRede(false))
    expect(screen.getByRole('button', { name: 'Cadastrar' })).toBeDisabled()
    expect(screen.getByLabelText('Nome')).toHaveDisplayValue(DADOS.nome)
    await act(async () => definirRede(true))
    expect(screen.getByRole('button', { name: 'Cadastrar' })).toBeEnabled()
  })

  it.each([
    [() => Promise.reject(new TypeError('Network request failed')), SEM_SERVIDOR],
    [erroDaApi(429, 'MUITAS_TENTATIVAS'), MUITAS],
    [() => new Response('falhou', { status: 500 }), GENERICO],
  ])('falha na consulta mostra o texto e "Tentar de novo", com o mesmo token (%#)', async (falha, texto) => {
    let falhar = true
    const api = apiFalsa(rotas({ [CONSULTA]: () => (falhar ? falha() : semConteudo()) }))
    await abrirApp(api)
    await colarConvite()
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Cadastrar' })).toBeNull()
    falhar = false
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('button', { name: 'Cadastrar' })).toBeOnTheScreen()
    const corpos = pedidosA(api, CONSULTA).map((pedido) => pedido.corpo)
    expect(corpos).toEqual([{ token: 'abc123' }, { token: 'abc123' }])
  })

  it('"Voltar à entrada" leva à entrada e desmonta o fluxo', async () => {
    await abrirCadastro(apiFalsa(rotas({ [CADASTRO]: CADASTRO_ACEITO })))
    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Voltar à entrada' }))
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(screen).toHavePathname('/entrar')
    // Voltou à entrada que já estava na pilha, sem empilhar outra.
    expect(router.canGoBack()).toBe(false)
    // O e-mail informado saiu da memória com o fluxo.
    await act(async () => router.push('/verifique-o-email'))
    await waitFor(() => expect(screen).toHavePathname('/abrir-link'))
  })

  it('"Voltar" no cadastro leva a "Abrir um link"', async () => {
    await abrirCadastro(apiFalsa(rotas()))
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('header', { name: 'Abrir um link' })).toBeOnTheScreen()
  })
})
