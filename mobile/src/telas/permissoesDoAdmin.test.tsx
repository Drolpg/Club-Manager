import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirPermissoes,
  apiDasConcessoes,
  CONCEDER,
  concessao,
  CONCESSOES,
  idDoItem,
  rotaDeRevogar,
  type ConcessaoFalsa,
} from '@/test/permissoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import { quantos } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const espiarAlerta = () => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
const botao = (nome: string) => screen.getByRole('button', { name: nome })
const concederBotao = () => botao('Conceder')

async function escolher(seletor: string, opcao: string) {
  await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${seletor}, `) }))
  await fireEvent.press(await screen.findByRole('radio', { name: opcao }))
}

async function abrir(...argumentos: Parameters<typeof apiDasConcessoes>) {
  const api = apiDasConcessoes(...argumentos)
  await abrirPermissoes(api)
  await screen.findByText('Muda cores e escudo.')
  return api
}

const lista = (...concessoes: ConcessaoFalsa[]) => () => json(200, concessoes)

const corpoEnviado = (api: ReturnType<typeof apiDasConcessoes>) =>
  api.pedidos.find((pedido) => pedido.rota === CONCEDER)?.corpo

const confirmarUltimo = (alerta: ReturnType<typeof espiarAlerta>) =>
  act(async () => alerta.mock.calls.at(-1)?.[2]?.[1]?.onPress?.())

describe('tela "Permissões" do admin (RF-169)', () => {
  it('mostra o catálogo com nome e descrição', async () => {
    await abrir()
    expect(screen.getByRole('header', { name: 'Catálogo' })).toBeOnTheScreen()
    expect(screen.getByText('Gerenciar a marca')).toBeOnTheScreen()
    expect(screen.getByText('Todas as permissões.')).toBeOnTheScreen()
  })

  it('sem concessões, diz que não há nenhuma', async () => {
    await abrir()
    expect(await screen.findByText('Nenhuma concessão ativa.')).toBeOnTheScreen()
  })

  it('lista cada concessão com permissão, alvo, data e "Revogar" conforme as ações', async () => {
    const primeira = concessao(1)
    const segunda = concessao(2, {
      permissao: 'codigo_fora_do_catalogo',
      alvo_tipo: 'USUARIO',
      alvo: { id: idDoItem(7), nome: 'Diego Lima' },
      acoes: [],
    })
    await abrir({ [CONCESSOES]: lista(primeira, segunda) })

    const cartao = within(await screen.findByTestId(`concessao-${primeira.id}`))
    expect(cartao.getByText('Gerenciar a marca')).toBeOnTheScreen()
    expect(cartao.getByText('Cargo: Tesoureiro')).toBeOnTheScreen()
    expect(cartao.getByText('Desde')).toBeOnTheScreen()
    expect(cartao.getByText('05/03/2026 14:07')).toBeOnTheScreen()
    expect(cartao.getByRole('button', { name: 'Revogar' })).toBeOnTheScreen()

    const outro = within(screen.getByTestId(`concessao-${segunda.id}`))
    expect(outro.getByText('codigo_fora_do_catalogo')).toBeOnTheScreen()
    expect(outro.getByText('Usuário: Diego Lima')).toBeOnTheScreen()
    expect(outro.queryByRole('button')).toBeNull()
  })

  it('conceder só libera com permissão e alvo, e trocar "Conceder a" limpa o alvo', async () => {
    await abrir()
    expect(concederBotao()).toBeDisabled()
    await escolher('Permissão', 'Gerenciar a marca')
    expect(concederBotao()).toBeDisabled()
    await escolher('Cargo', 'Tesoureiro')
    expect(concederBotao()).toBeEnabled()

    await escolher('Conceder a', 'Um setor')
    expect(botao('Setor, Escolha…')).toBeOnTheScreen()
    expect(concederBotao()).toBeDisabled()
    await escolher('Conceder a', 'Uma pessoa')
    expect(botao('Usuário, Escolha…')).toBeOnTheScreen()
  })

  it('o seletor abre e fecha, dizendo o estado', async () => {
    await abrir()
    await screen.findByRole('button', { name: 'Permissão, Escolha…' })
    expect(botao('Permissão, Escolha…')).toBeCollapsed()
    await fireEvent.press(botao('Permissão, Escolha…'))
    expect(botao('Permissão, Escolha…')).toBeExpanded()
    await fireEvent.press(screen.getByRole('radio', { name: 'Gerenciar a marca' }))
    expect(botao('Permissão, Gerenciar a marca')).toBeCollapsed()
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('conceder pede confirmação, envia um pedido só e atualiza a lista', async () => {
    const alerta = espiarAlerta()
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir({
      [CONCEDER]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await escolher('Permissão', 'Gerenciar a marca')
    await escolher('Conceder a', 'Uma pessoa')
    await escolher('Usuário', 'Diego Lima')

    await fireEvent.press(concederBotao())
    const [titulo, mensagem, botoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Conceder')
    expect(mensagem).toBe('Conceder "Gerenciar a marca" a Diego Lima?')
    await act(async () => botoes?.[0]?.onPress?.())
    expect(quantos(api, CONCEDER)).toBe(0)

    await act(async () => {
      botoes?.[1]?.onPress?.()
      botoes?.[1]?.onPress?.()
    })
    expect(concederBotao()).toBeDisabled()
    expect(quantos(api, CONCEDER)).toBe(1)
    expect(corpoEnviado(api)).toEqual({
      permissao: 'marca.gerenciar',
      alvo_tipo: 'USUARIO',
      alvo_id: idDoItem(7),
    })

    const nova = concessao(3, { alvo_tipo: 'USUARIO', alvo: { id: idDoItem(7), nome: 'Diego Lima' } })
    api.rotas[CONCESSOES] = lista(nova)
    await act(async () => responder(json(201, nova)))
    expect(await screen.findByTestId(`concessao-${nova.id}`)).toBeOnTheScreen()
    expect(screen.queryByText('Esta concessão já existia.')).toBeNull()
  })

  it.each([
    ['a API responde que já existia', 200, false],
    ['a concessão já está na lista', 201, true],
  ])('avisa a repetição quando %s', async (_caso, status, naLista) => {
    const alerta = espiarAlerta()
    const existente = concessao(1)
    await abrir({
      [CONCESSOES]: naLista ? lista(existente) : lista(),
      [CONCEDER]: () => json(status, existente),
    })
    if (naLista) await screen.findByTestId(`concessao-${existente.id}`)
    await escolher('Permissão', 'Gerenciar a marca')
    await escolher('Cargo', 'Tesoureiro')
    await fireEvent.press(concederBotao())
    await confirmarUltimo(alerta)
    expect(await screen.findByText('Esta concessão já existia.')).toBeOnTheScreen()
  })

  it('mostra a recusa do acesso total a um cargo', async () => {
    const alerta = espiarAlerta()
    await abrir({ [CONCEDER]: erroDaApi(422, 'ACESSO_TOTAL_SO_PARA_USUARIO', 'da API') })
    await escolher('Permissão', 'Acesso total')
    await escolher('Cargo', 'Tesoureiro')
    await fireEvent.press(concederBotao())
    await confirmarUltimo(alerta)
    expect(
      await screen.findByText('O acesso total só pode ser concedido a uma pessoa.'),
    ).toBeOnTheScreen()
  })

  it('revogar pede confirmação, revoga e atualiza a lista', async () => {
    const alerta = espiarAlerta()
    const ativa = concessao(1)
    const api = await abrir({
      [CONCESSOES]: lista(ativa),
      [rotaDeRevogar(ativa.id)]: () => json(200, { ...ativa, acoes: [] }),
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Revogar' }))
    const [titulo, mensagem, botoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Revogar')
    expect(mensagem).toBe(
      'Quem só tinha "Gerenciar a marca" por esta concessão deixa de poder no próximo pedido.',
    )
    await act(async () => botoes?.[0]?.onPress?.())
    expect(quantos(api, rotaDeRevogar(ativa.id))).toBe(0)

    api.rotas[CONCESSOES] = lista()
    await confirmarUltimo(alerta)
    expect(await screen.findByText('Nenhuma concessão ativa.')).toBeOnTheScreen()
    expect(quantos(api, rotaDeRevogar(ativa.id))).toBe(1)
  })

  it('uma concessão já revogada mostra o erro e a lista é recarregada', async () => {
    const alerta = espiarAlerta()
    const ativa = concessao(1)
    const api = await abrir({
      [CONCESSOES]: lista(ativa),
      [rotaDeRevogar(ativa.id)]: erroDaApi(409, 'CONCESSAO_JA_REVOGADA', 'da API'),
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Revogar' }))
    const antes = quantos(api, CONCESSOES)
    await confirmarUltimo(alerta)
    expect(await screen.findByText('Esta concessão já foi revogada.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, CONCESSOES)).toBe(antes + 1))
  })

  it('a falha de uma consulta mostra o erro e deixa tentar de novo', async () => {
    const api = apiDasConcessoes({ [CONCESSOES]: erroDaApi(500, 'ERRO', 'A consulta falhou.') })
    await abrirPermissoes(api)
    expect(await screen.findByText('A consulta falhou.')).toBeOnTheScreen()
    api.rotas[CONCESSOES] = lista()
    await fireEvent.press(botao('Tentar de novo'))
    expect(await screen.findByText('Nenhuma concessão ativa.')).toBeOnTheScreen()
  })
})
