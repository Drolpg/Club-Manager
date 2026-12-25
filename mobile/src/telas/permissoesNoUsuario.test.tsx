import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  concessao,
  CONCESSOES,
  detalhe,
  origem,
  REFERENCIAS,
  referencias,
  rotaDeRevogar,
  rotaDoAcessoTotal,
  rotaDoDetalhe,
  type DetalheFalso,
} from '@/test/permissoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirUsuario,
  apiDaAdministracao,
  idDoUsuario,
  listaDeAparelhos,
  listaDeUsuarios,
  quantos,
  rotaDaAcaoNoUsuario,
  rotaDasSessoes,
  rotaDoHistoricoDoUsuario,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const ID = idDoUsuario(1)
const SEM_TOTAL = detalhe()
const COM_TOTAL = detalhe({
  acesso_total: { concedido: true, concessao_id: concessao(1).id },
  acoes: ['classificar', 'revogar_acesso_total'],
})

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

async function abrir(atual: DetalheFalso, extras: Parameters<typeof apiDaAdministracao>[1] = {}) {
  const api = apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
    [rotaDoDetalhe(ID)]: () => json(200, atual),
    [REFERENCIAS]: () => json(200, referencias()),
    [CONCESSOES]: () => json(200, []),
    [rotaDoHistoricoDoUsuario(ID)]: () => json(200, []),
    [rotaDasSessoes(ID)]: listaDeAparelhos(),
    ...extras,
  })
  await abrirUsuario(api, ID)
  await screen.findByRole('header', { name: 'Permissões' })
  return api
}

describe('"Permissões" na tela do usuário (RF-169)', () => {
  it('lista cada permissão efetiva com todas as origens', async () => {
    const origens = [
      origem('ADMIN'),
      origem('CARGO', 'Tesoureiro'),
      origem('SETOR', 'Base'),
      origem('INDIVIDUAL'),
      origem('ACESSO_TOTAL'),
    ]
    await abrir(detalhe({ permissoes: [{ codigo: 'marca.gerenciar', nome: 'Gerenciar a marca', origens }] }))

    expect(screen.getByText('Gerenciar a marca')).toBeOnTheScreen()
    expect(
      screen.getByText(
        'por ser admin; pelo cargo Tesoureiro; pelo setor Base; por concessão individual; pelo acesso total',
      ),
    ).toBeOnTheScreen()
    expect(screen.queryByText('Nenhuma permissão.')).toBeNull()
  })

  it('sem permissão nem acesso total, diz isso e oferece conceder', async () => {
    await abrir(SEM_TOTAL)
    expect(screen.getByText('Nenhuma permissão.')).toBeOnTheScreen()
    expect(screen.getByText('Acesso total: não concedido.')).toBeOnTheScreen()
    expect(botao('Conceder acesso total')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Revogar acesso total' })).toBeNull()
  })

  it('sem as ações, não há botão de acesso total', async () => {
    await abrir(detalhe({ acoes: [] }))
    expect(screen.queryByRole('button', { name: /acesso total/ })).toBeNull()
  })

  it('conceder acesso total pede confirmação, envia um pedido só e atualiza', async () => {
    const alerta = espiarAlerta()
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir(SEM_TOTAL, {
      [rotaDoAcessoTotal(ID)]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await fireEvent.press(screen.getByTestId('usuario-historico'))
    await waitFor(() => expect(quantos(api, rotaDoHistoricoDoUsuario(ID))).toBe(1))

    await fireEvent.press(botao('Conceder acesso total'))
    const [titulo, mensagem, botoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Conceder acesso total')
    expect(mensagem).toBe(
      'Diego Lima passa a ter todas as permissões do catálogo, menos auto-aprovação e a administração ' +
        'do sistema. A pessoa é notificada.',
    )
    await act(async () => botoes?.[0]?.onPress?.())
    expect(quantos(api, rotaDoAcessoTotal(ID))).toBe(0)
    await act(async () => {
      botoes?.[1]?.onPress?.()
      botoes?.[1]?.onPress?.()
    })
    expect(botao('Conceder acesso total')).toBeDisabled()
    expect(quantos(api, rotaDoAcessoTotal(ID))).toBe(1)

    api.rotas[rotaDoDetalhe(ID)] = () => json(200, COM_TOTAL)
    await act(async () => responder(json(201, COM_TOTAL)))
    expect(await screen.findByText('Acesso total: concedido.')).toBeOnTheScreen()
    expect(botao('Revogar acesso total')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, rotaDoHistoricoDoUsuario(ID))).toBe(2))
  })

  it('revogar acesso total usa a concessão que o detalhe informa', async () => {
    const alerta = espiarAlerta()
    const revogar = rotaDeRevogar(concessao(1).id)
    const api = await abrir(COM_TOTAL, { [revogar]: () => json(200, concessao(1, { acoes: [] })) })

    await fireEvent.press(botao('Revogar acesso total'))
    expect(alerta.mock.calls[0]?.[1]).toBe(
      'Diego Lima perde agora as permissões vindas do acesso total e recebe uma notificação.',
    )
    api.rotas[rotaDoDetalhe(ID)] = () => json(200, SEM_TOTAL)
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    expect(await screen.findByText('Acesso total: não concedido.')).toBeOnTheScreen()
    expect(quantos(api, revogar)).toBe(1)
  })

  it('uma recusa mostra o texto e recarrega o detalhe', async () => {
    const alerta = espiarAlerta()
    const revogar = rotaDeRevogar(concessao(1).id)
    const api = await abrir(COM_TOTAL, { [revogar]: erroDaApi(409, 'CONCESSAO_JA_REVOGADA', 'da API') })
    const antes = quantos(api, rotaDoDetalhe(ID))
    await fireEvent.press(botao('Revogar acesso total'))
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    expect(await screen.findByText('Esta concessão já foi revogada.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, rotaDoDetalhe(ID))).toBe(antes + 1))
  })

  it('uma ação de conta atualiza as permissões', async () => {
    const alerta = espiarAlerta()
    const admin = usuarioDoAdmin(1, { admin: true })
    const api = await abrir(SEM_TOTAL, {
      [rotaDaAcaoNoUsuario(ID, 'tornar_admin')]: () => json(200, admin),
    })
    await fireEvent.press(botao('Tornar admin'))
    api.rotas[USUARIOS] = listaDeUsuarios(admin)
    api.rotas[rotaDoDetalhe(ID)] = () =>
      json(
        200,
        detalhe({
          permissoes: [{ codigo: 'marca.gerenciar', nome: 'Gerenciar a marca', origens: [origem('ADMIN')] }],
        }),
      )
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    expect(await screen.findByText('por ser admin')).toBeOnTheScreen()
  })
})
