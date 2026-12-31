// Corrigir o nome e pedir a troca do e-mail de uma conta, na tela do usuário (RF-181 e RF-182).
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'

import { erroDaApi, json, sessaoAtual, USUARIO_A, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirNivel, NIVEL, pedidosDeConfirmacao, recusarConfirmacao } from '@/test/protecaoFalsa'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirMais,
  abrirUsuario,
  apiDaAdministracao,
  idDoUsuario,
  listaDeUsuarios,
  quantos,
  rotaDaAcaoNoUsuario,
  rotaDoHistoricoDoUsuario,
  usuarioDoAdmin,
  USUARIOS,
  type UsuarioFalso,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const ID = idDoUsuario(1)
const NOME = rotaDaAcaoNoUsuario(ID, 'nome')
const EMAIL = rotaDaAcaoNoUsuario(ID, 'trocar-email')
const HISTORICO = rotaDoHistoricoDoUsuario(ID)
const ativo = usuarioDoAdmin(1, { acoes: ['desativar', 'corrigir_nome', 'trocar_email'] })
const aceito: Responder = () => new Response(null, { status: 202 })

let alerta: jest.SpyInstance

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrir(usuario: UsuarioFalso = ativo, extras: Record<string, Responder> = {}) {
  const api = apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuario),
    [HISTORICO]: () => json(200, []),
    ...extras,
  })
  await abrirUsuario(api, usuario.id)
  await screen.findByRole('header', { name: usuario.nome })
  return api
}

const tocar = (nome: string) => fireEvent.press(screen.getByRole('button', { name: nome }))
const digitar = (campo: string, texto: string) => fireEvent.changeText(screen.getByLabelText(campo), texto)

function dialogo() {
  const [titulo, texto, botoes] = alerta.mock.calls.at(-1) as [string, string, AlertButton[]]
  return { titulo, texto, confirmar: () => act(async () => botoes[1]?.onPress?.()) }
}

async function pedirNome(nome: string) {
  await tocar('Corrigir nome')
  await digitar('Nome', nome)
  await tocar('Salvar nome')
}

async function pedirEmail(email: string) {
  await tocar('Trocar e-mail')
  await digitar('E-mail novo', email)
  await tocar('Enviar o link')
}

describe('os botões são os da API', () => {
  it.each([
    [['desativar', 'corrigir_nome', 'trocar_email'], ['Corrigir nome', 'Trocar e-mail']],
    [['reativar', 'corrigir_nome', 'anonimizar'], ['Corrigir nome']],
    [['tornar_admin'], []],
    [[], []],
  ])('com as ações %j, mostra %j', async (acoes, esperados) => {
    await abrir(usuarioDoAdmin(1, { acoes }))
    const naTela = ['Corrigir nome', 'Trocar e-mail'].filter((nome) =>
      screen.queryByRole('button', { name: nome }),
    )
    expect(naTela).toEqual(esperados)
  })
})

describe('corrigir o nome (RF-181)', () => {
  it('confirma, envia uma vez e mostra o nome novo na tela, na lista e no histórico', async () => {
    const corrigido = { ...ativo, nome: 'Diego de Lima' }
    const api = apiDaAdministracao(['gerenciar_usuarios'], {
      [USUARIOS]: listaDeUsuarios(ativo),
      [HISTORICO]: () => json(200, []),
      [NOME]: () => json(200, corrigido),
    })
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId('mais-usuarios'))
    await fireEvent.press(await screen.findByTestId(`usuario-${ID}`))
    await fireEvent.press(await screen.findByRole('button', { name: 'Ver histórico' }))
    await waitFor(() => expect(quantos(api, HISTORICO)).toBe(1))

    await tocar('Corrigir nome')
    expect(
      screen.getByText(
        'O nome novo aparece em todo o sistema, também nos registros antigos. O nome de usuário não muda. ' +
          'A pessoa recebe um e-mail avisando da correção.',
      ),
    ).toBeOnTheScreen()
    expect(screen.getByLabelText('Nome')).toHaveDisplayValue('Diego Lima')
    await digitar('Nome', '  Diego de Lima ')
    await tocar('Salvar nome')
    expect(dialogo()).toMatchObject({
      titulo: 'Corrigir nome',
      texto: 'Diego Lima passa a aparecer como Diego de Lima em todo o sistema.',
    })
    expect(quantos(api, NOME)).toBe(0)

    api.rotas[USUARIOS] = listaDeUsuarios(corrigido)
    await dialogo().confirmar()
    expect(await screen.findByText('Nome corrigido para Diego de Lima.')).toBeOnTheScreen()
    expect(await screen.findByRole('header', { name: 'Diego de Lima' })).toBeOnTheScreen()
    expect(screen.queryByLabelText('Nome')).toBeNull()
    const pedidos = api.pedidos.filter(({ rota }) => rota === NOME)
    expect(pedidos.map(({ corpo }) => corpo)).toEqual([{ nome: 'Diego de Lima' }])
    expect(pedidosDeConfirmacao).toHaveLength(1)
    await waitFor(() => expect(quantos(api, HISTORICO)).toBe(2))

    await fireEvent.press(screen.getByTestId('usuario-voltar'))
    const linha = within(await screen.findByTestId(`usuario-${ID}`))
    expect(linha.getByText('Diego de Lima')).toBeOnTheScreen()
  })

  it('de uma conta desativada, não promete o e-mail', async () => {
    await abrir(usuarioDoAdmin(1, { situacao: 'INATIVO', acoes: ['reativar', 'corrigir_nome'] }))
    await tocar('Corrigir nome')
    expect(screen.getByText(/O nome de usuário não muda\.$/)).toBeOnTheScreen()
    expect(screen.queryByText(/recebe um e-mail/)).toBeNull()
  })

  it('o mesmo nome e o nome vazio não saem do aparelho', async () => {
    const api = await abrir()
    await pedirNome(' Diego Lima ')
    expect(screen.getByText('Digite um nome diferente do atual.')).toBeOnTheScreen()
    await digitar('Nome', '   ')
    expect(screen.queryByText('Digite um nome diferente do atual.')).toBeNull()
    expect(screen.getByRole('button', { name: 'Salvar nome' })).toBeDisabled()
    expect(alerta).not.toHaveBeenCalled()
    expect(quantos(api, NOME)).toBe(0)
  })

  it('o motivo da API aparece no campo, com o que foi digitado', async () => {
    await abrir(ativo, {
      [NOME]: erroDaApi(400, 'VALIDATION_ERROR', 'Confira.', { nome: ['Digite o nome completo.'] }),
    })
    await pedirNome('D')
    await dialogo().confirmar()
    expect(await screen.findByText('Digite o nome completo.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Nome')).toHaveDisplayValue('D')
  })

  it.each([
    [422, 'USUARIO_NAO_ESTA_ATIVO', 'Quem ainda não verificou o e-mail não pode ter o nome corrigido.'],
    [429, 'MUITAS_TENTATIVAS', 'Muitas correções na última hora. Espere para corrigir de novo.'],
  ])('a recusa %s %s fala desta ação', async (status, codigo, texto) => {
    await abrir(ativo, { [NOME]: erroDaApi(status, codigo) })
    await pedirNome('Diego de Lima')
    await dialogo().confirmar()
    expect(await screen.findByText(texto)).toBeOnTheScreen()
  })

  it('da própria conta, a saudação passa a usar o nome novo', async () => {
    const eu = { ...ativo, id: USUARIO_A.id, nome: USUARIO_A.nome }
    const rota = rotaDaAcaoNoUsuario(eu.id, 'nome')
    const api = await abrir(eu, {
      [rotaDoHistoricoDoUsuario(eu.id)]: () => json(200, []),
      [rota]: () => json(200, { ...eu, nome: 'Bia Diretora' }),
    })
    await pedirNome('Bia Diretora')
    api.rotas['GET /api/v1/acesso/app/sessao/'] = sessaoAtual({ ...USUARIO_A, nome: 'Bia Diretora' })
    await dialogo().confirmar()
    await screen.findByText('Nome corrigido para Bia Diretora.')
    await fireEvent.press(screen.getByRole('tab', { name: 'Início' }))
    expect(await screen.findByText(/^Olá, Bia/)).toBeOnTheScreen()
  })
})

describe('trocar o e-mail (RF-182)', () => {
  it('pede o link e continua mostrando o e-mail atual', async () => {
    const api = await abrir(ativo, { [EMAIL]: aceito })
    await tocar('Trocar e-mail')
    expect(screen.getByText('E-mail atual de Diego Lima: diego@example.org')).toBeOnTheScreen()
    expect(screen.getByText(/^Nada muda agora\./)).toBeOnTheScreen()
    expect(screen.getByText(/as sessões da pessoa terminam/)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Enviar o link' })).toBeDisabled()

    await digitar('E-mail novo', ' novo@example.org ')
    await tocar('Enviar o link')
    expect(dialogo()).toMatchObject({
      titulo: 'Enviar o link',
      texto: 'O link vai para novo@example.org. Confira o endereço antes de enviar.',
    })
    await dialogo().confirmar()
    expect(
      await screen.findByText(
        'Enviamos o link para novo@example.org. Ele vale 24 horas. O e-mail só muda quando a pessoa abrir o ' +
          'link e digitar a senha da conta.',
      ),
    ).toBeOnTheScreen()
    expect(screen.getByText('diego@example.org')).toBeOnTheScreen()
    const pedidos = api.pedidos.filter(({ rota }) => rota === EMAIL)
    expect(pedidos.map(({ corpo }) => corpo)).toEqual([{ email: 'novo@example.org' }])
  })

  it.each([
    [422, 'USUARIO_NAO_ESTA_ATIVO', 'Só uma conta ativa pode trocar de e-mail.'],
    [429, 'MUITAS_TENTATIVAS', 'Muitos pedidos de troca na última hora. Espere para pedir de novo.'],
  ])('a recusa %s %s fala desta ação', async (status, codigo, texto) => {
    await abrir(ativo, { [EMAIL]: erroDaApi(status, codigo) })
    await pedirEmail('novo@example.org')
    await dialogo().confirmar()
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.getByLabelText('E-mail novo')).toHaveDisplayValue('novo@example.org')
  })
})

describe('proteção do aparelho e do que foi digitado', () => {
  it.each([
    ['sem bloqueio de tela', () => definirNivel(NIVEL.NENHUM), 'Configure um bloqueio de tela para fazer isto.'],
    [
      'com a confirmação cancelada',
      () => recusarConfirmacao('user_cancel'),
      'Confirmação cancelada. A ação não foi executada.',
    ],
  ])('%s, nada é enviado', async (_caso, preparar, texto) => {
    const api = await abrir(ativo, { [NOME]: () => json(200, ativo), [EMAIL]: aceito })
    preparar()
    await pedirNome('Diego de Lima')
    await dialogo().confirmar()
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(quantos(api, NOME)).toBe(0)
  })

  it('trocar de formulário ou fechar com algo digitado pergunta antes', async () => {
    await abrir()
    await tocar('Corrigir nome')
    await digitar('Nome', 'Diego de Lima')
    await tocar('Trocar e-mail')
    await fireEvent.press(await screen.findByTestId('descarte-continuar'))
    expect(screen.getByLabelText('Nome')).toHaveDisplayValue('Diego de Lima')
    await tocar('Fechar')
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    expect(screen.queryByLabelText('Nome')).toBeNull()
    await tocar('Trocar e-mail')
    expect(screen.getByLabelText('E-mail novo')).toBeOnTheScreen()
  })

  it('sem rede, o formulário fica e o envio espera', async () => {
    await abrir()
    await tocar('Corrigir nome')
    await digitar('Nome', 'Diego de Lima')
    await act(async () => definirRede(false))
    expect(screen.getByRole('button', { name: 'Salvar nome' })).toBeDisabled()
    expect(screen.getByLabelText('Nome')).toHaveDisplayValue('Diego de Lima')
  })
})
