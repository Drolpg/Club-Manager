// O admin resolve, pelo app, o cadastro de quem não verificou o e-mail (RF-206 e RF-207).
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'

import { erroDaApi, json, semConteudo, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirNivel, NIVEL, pedidosDeConfirmacao } from '@/test/protecaoFalsa'
import { definirRede } from '@/test/redeFalsa'
import {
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
const REENVIAR = rotaDaAcaoNoUsuario(ID, 'reenviar-verificacao')
const EXCLUIR = rotaDaAcaoNoUsuario(ID, 'excluir-cadastro')
const aceito: Responder = () => new Response(null, { status: 202 })
const pendente = usuarioDoAdmin(1, {
  situacao: 'AGUARDANDO_VERIFICACAO',
  com_cargo: false,
  acoes: ['reenviar_verificacao', 'excluir_cadastro'],
  verificar_ate: '2026-12-11T19:30:00-03:00',
})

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

async function abrir(usuario: UsuarioFalso = pendente, extras: Record<string, Responder> = {}) {
  const api = apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuario),
    [rotaDoHistoricoDoUsuario(ID)]: () => json(200, []),
    ...extras,
  })
  await abrirUsuario(api, ID)
  await screen.findByRole('header', { name: usuario.nome })
  return api
}

const tocar = (nome: string) => fireEvent.press(screen.getByRole('button', { name: nome }))
const confirmar = () => {
  const [, , botoes] = alerta.mock.calls.at(-1) as [string, string, AlertButton[]]
  return act(async () => botoes[1]?.onPress?.())
}

describe('cadastro que aguarda verificação', () => {
  it('mostra até quando vale e os botões da API', async () => {
    await abrir()
    expect(screen.getByText('Verificar até')).toBeOnTheScreen()
    expect(screen.getByText('11/12/2026 19:30')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Reenviar o link' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Excluir cadastro' })).toBeEnabled()
  })

  it('vencido o prazo, só resta excluir', async () => {
    await abrir({ ...pendente, acoes: ['excluir_cadastro'] })
    expect(screen.getByText('O prazo acabou.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Reenviar o link' })).toBeNull()
  })

  it('quem já verificou não tem prazo nem estes botões', async () => {
    await abrir(usuarioDoAdmin(1))
    expect(screen.queryByText('Verificar até')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Excluir cadastro' })).toBeNull()
  })

  it('reenviar confirma o endereço, sem pedir o aparelho, e não promete que chegou', async () => {
    const api = await abrir(pendente, { [REENVIAR]: aceito })
    await tocar('Reenviar o link')
    expect(alerta.mock.calls[0]?.[1]).toMatch(/diego@example\.org.*11\/12\/2026 19:30/)
    await confirmar()
    expect(await screen.findByText(/^Pedimos o envio de outro link para diego@example\.org/)).toBeOnTheScreen()
    expect(quantos(api, REENVIAR)).toBe(1)
    expect(pedidosDeConfirmacao).toHaveLength(0)
  })

  it.each([
    [422, 'PRAZO_DE_VERIFICACAO_VENCIDO', 'O prazo acabou, exclua.', 'O prazo acabou, exclua.'],
    [429, 'MUITAS_TENTATIVAS', 'x', 'Muitos envios na última hora. Espere para pedir de novo.'],
  ])('a recusa %s %s aparece, e a lista é pedida de novo', async (status, codigo, daApi, texto) => {
    const api = await abrir(pendente, { [REENVIAR]: erroDaApi(status, codigo, daApi) })
    const listas = quantos(api, USUARIOS)
    await tocar('Reenviar o link')
    await confirmar()
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, USUARIOS)).toBe(listas + 1))
  })

  it('excluir pede o aparelho, diz o efeito e leva aos convites', async () => {
    const api = await abrir(pendente, { [EXCLUIR]: semConteudo })
    await tocar('Excluir cadastro')
    expect(alerta.mock.calls[0]?.[1]).toMatch(/^O cadastro de Diego Lima sai do sistema, e não dá para desfazer/)
    expect(quantos(api, EXCLUIR)).toBe(0)
    api.rotas[USUARIOS] = listaDeUsuarios()
    await confirmar()
    expect(
      await screen.findByText(
        'Cadastro excluído. O nome de usuário e o e-mail ficaram livres. Gere outro convite.',
      ),
    ).toBeOnTheScreen()
    expect(pedidosDeConfirmacao).toHaveLength(1)
    expect(quantos(api, EXCLUIR)).toBe(1)
    expect(screen.queryByRole('header', { name: 'Diego Lima' })).toBeNull()
    await tocar('Ir para Convites')
    expect(await screen.findByRole('header', { name: 'Convites' })).toBeOnTheScreen()
  })

  it.each([
    ['Reenviar o link', REENVIAR],
    ['Excluir cadastro', EXCLUIR],
  ])('"%s" de um cadastro que já saiu diz que ele não existe mais', async (botao, rota) => {
    const api = await abrir(pendente, { [rota]: erroDaApi(404, 'NOT_FOUND', 'Usuário não encontrado.') })
    api.rotas[USUARIOS] = listaDeUsuarios()
    await tocar(botao)
    await confirmar()
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Diego Lima' })).toBeNull())
    expect(screen.getByText(/^Este cadastro não existe mais/)).toBeOnTheScreen()
    expect(screen.queryByText(/Algo deu errado|Não encontrado/)).toBeNull()
    await tocar('Ir para Convites')
    expect(await screen.findByRole('header', { name: 'Convites' })).toBeOnTheScreen()
  })

  it('se a lista não recarregar, a recusa já diz que ele não existe mais', async () => {
    const api = await abrir(pendente, { [EXCLUIR]: erroDaApi(404, 'NOT_FOUND', 'Usuário não encontrado.') })
    api.rotas[USUARIOS] = erroDaApi(500, 'INTERNAL_ERROR')
    await tocar('Excluir cadastro')
    await confirmar()
    expect(await screen.findByText(/^Este cadastro não existe mais/)).toBeOnTheScreen()
  })

  it('sem bloqueio de tela, nada é excluído', async () => {
    const api = await abrir(pendente, { [EXCLUIR]: semConteudo })
    definirNivel(NIVEL.NENHUM)
    await tocar('Excluir cadastro')
    await confirmar()
    expect(await screen.findByText('Configure um bloqueio de tela para fazer isto.')).toBeOnTheScreen()
    expect(quantos(api, EXCLUIR)).toBe(0)
  })
})
