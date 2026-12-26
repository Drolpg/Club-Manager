import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { historicoNaTela } from '@/test/historicoNaTela'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirConvites,
  abrirMais,
  ACOES_DE_ACESSO,
  apiDaAdministracao,
  convite,
  CONVITES,
  GERAR_CONVITE,
  idDoConvite,
  listaDeConvites,
  quantos,
  rotaDeRegenerar,
  rotaDeRevogar,
  rotaDoHistoricoDoConvite,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const ID = idDoConvite(1)
const GERENCIA = ['gerenciar_convites']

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

describe('lista de convites', () => {
  it('mostra a situação, quem gerou e as duas datas, como vieram da API', async () => {
    await abrirConvites(
      apiDaAdministracao(GERENCIA, {
        [CONVITES]: listaDeConvites(
          convite(1),
          convite(2, { situacao: 'USADO', acoes: [] }),
          convite(3, { situacao: 'EXPIRADO', acoes: ['regenerar'] }),
          convite(4, { situacao: 'REVOGADO', acoes: [] }),
        ),
      }),
    )
    const primeiro = within(await screen.findByTestId(`convite-${ID}`))
    expect(primeiro.getByText('Ativo')).toBeOnTheScreen()
    expect(primeiro.getByText('Gerado por Carla Admin')).toBeOnTheScreen()
    expect(primeiro.getByText('Gerado em 10/12/2026 14:05')).toBeOnTheScreen()
    expect(primeiro.getByText('Expira em 11/12/2026 14:05')).toBeOnTheScreen()
    expect(screen.getByText('Usado')).toBeOnTheScreen()
    expect(screen.getByText('Expirado')).toBeOnTheScreen()
    expect(screen.getByText('Revogado')).toBeOnTheScreen()
  })

  it('mostra "Regenerar" e "Revogar" só pelo que a API informa', async () => {
    await abrirConvites(
      apiDaAdministracao(GERENCIA, {
        [CONVITES]: listaDeConvites(
          convite(1),
          convite(2, { situacao: 'USADO', acoes: ['outra_coisa'] }),
          convite(3, { situacao: 'EXPIRADO', acoes: ['regenerar'] }),
        ),
      }),
    )
    const ativo = within(await screen.findByTestId(`convite-${ID}`))
    expect(ativo.getByRole('button', { name: 'Regenerar' })).toBeOnTheScreen()
    expect(ativo.getByRole('button', { name: 'Revogar' })).toBeOnTheScreen()
    const usado = within(screen.getByTestId(`convite-${idDoConvite(2)}`))
    expect(usado.queryByRole('button', { name: 'Regenerar' })).toBeNull()
    expect(usado.queryByRole('button', { name: 'Revogar' })).toBeNull()
    const expirado = within(screen.getByTestId(`convite-${idDoConvite(3)}`))
    expect(expirado.getByRole('button', { name: 'Regenerar' })).toBeOnTheScreen()
    expect(expirado.queryByRole('button', { name: 'Revogar' })).toBeNull()
  })

  it('sem convite nenhum, diz que não há', async () => {
    await abrirConvites(apiDaAdministracao(GERENCIA))
    expect(await screen.findByText('Nenhum convite.')).toBeOnTheScreen()
  })

  it('se a lista falhar, mostra o erro e tenta de novo', async () => {
    const api = apiDaAdministracao(GERENCIA, { [CONVITES]: erroDaApi(500, 'ERRO', 'A lista falhou.') })
    await abrirConvites(api)
    expect(await screen.findByText('A lista falhou.')).toBeOnTheScreen()
    api.rotas[CONVITES] = listaDeConvites(convite(1))
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByTestId(`convite-${ID}`)).toBeOnTheScreen()
  })
})

describe('revogar e regenerar', () => {
  it('revogar pede confirmação; "Cancelar" não envia pedido', async () => {
    const alerta = espiarAlerta()
    const api = apiDaAdministracao(GERENCIA, { [CONVITES]: listaDeConvites(convite(1)) })
    await abrirConvites(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Revogar' }))
    const [titulo, texto, botoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Revogar')
    expect(texto).toBe('O link deixa de funcionar.')
    expect(botoes?.map((botao) => botao.text)).toEqual(['Cancelar', 'Revogar'])
    await act(async () => botoes?.[0]?.onPress?.())
    expect(quantos(api, rotaDeRevogar(ID))).toBe(0)
  })

  it('revogar confirmado envia um pedido só, bloqueia os botões e recarrega a lista', async () => {
    const alerta = espiarAlerta()
    let responder: (resposta: Response) => void = () => undefined
    const api = apiDaAdministracao(GERENCIA, {
      [CONVITES]: listaDeConvites(convite(1)),
      [rotaDeRevogar(ID)]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await abrirConvites(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Revogar' }))
    const confirmar = alerta.mock.calls[0]?.[2]?.[1]?.onPress
    await act(async () => {
      confirmar?.()
      confirmar?.()
    })
    expect(screen.getByRole('button', { name: 'Revogar' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Regenerar' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Gerar convite' })).toBeDisabled()
    expect(quantos(api, rotaDeRevogar(ID))).toBe(1)

    const revogado = convite(1, { situacao: 'REVOGADO', acoes: [] })
    api.rotas[CONVITES] = listaDeConvites(revogado)
    await act(async () => responder(json(200, revogado)))
    expect(await screen.findByText('Revogado')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Revogar' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Gerar convite' })).toBeEnabled()
    expect(quantos(api, CONVITES)).toBe(2)
  })

  it('regenerar pede confirmação com o efeito escrito', async () => {
    const alerta = espiarAlerta()
    await abrirConvites(apiDaAdministracao(GERENCIA, { [CONVITES]: listaDeConvites(convite(1)) }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Regenerar' }))
    const [titulo, texto, botoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Regenerar')
    expect(texto).toBe('O link atual deixa de funcionar e um novo é criado, com 24 horas.')
    expect(botoes?.map((botao) => botao.text)).toEqual(['Cancelar', 'Regenerar'])
  })

  it('a recusa da API mostra a mensagem dela', async () => {
    const alerta = espiarAlerta()
    const api = apiDaAdministracao(GERENCIA, {
      [CONVITES]: listaDeConvites(convite(1)),
      [rotaDeRegenerar(ID)]: erroDaApi(409, 'CONVITE_NAO_ESTA_ATIVO', 'Este convite já foi usado.'),
    })
    await abrirConvites(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Regenerar' }))
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    expect(await screen.findByText('Este convite já foi usado.')).toBeOnTheScreen()
  })

  it('um 403 na escrita mostra a mensagem e consulta as ações de novo', async () => {
    const api = apiDaAdministracao(GERENCIA, {
      [GERAR_CONVITE]: erroDaApi(403, 'PERMISSION_DENIED', 'Sem permissão.'),
    })
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId('mais-convites'))
    await screen.findByText('Nenhum convite.')
    const antes = quantos(api, ACOES_DE_ACESSO)
    const sessoes = quantos(api, 'GET /api/v1/acesso/app/sessao/')

    await fireEvent.press(screen.getByRole('button', { name: 'Gerar convite' }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DE_ACESSO)).toBe(antes + 1))
    expect(quantos(api, CONVITES)).toBe(1)
    expect(quantos(api, 'GET /api/v1/acesso/app/sessao/')).toBe(sessoes)
  })

  it('um 403 na lista mostra a mensagem e consulta as ações de novo', async () => {
    const api = apiDaAdministracao(GERENCIA, {
      [CONVITES]: erroDaApi(403, 'PERMISSION_DENIED', 'Sem permissão.'),
    })
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId('mais-convites'))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DE_ACESSO)).toBe(2))
  })
})

describe('histórico do convite', () => {
  it('só é pedido em "Ver histórico" e lista a ação, o ator e a data', async () => {
    const rota = rotaDoHistoricoDoConvite(ID)
    const api = apiDaAdministracao(GERENCIA, {
      [CONVITES]: listaDeConvites(convite(1)),
      [rota]: () =>
        json(200, [
          {
            acao: 'CONVITE_REVOGADO',
            ator: null,
            justificativa: '',
            criado_em: '2026-12-11T09:00:00-03:00',
          },
          {
            acao: 'CONVITE_GERADO',
            ator: { id: ID, nome: 'Carla Admin' },
            justificativa: '',
            criado_em: '2026-12-10T14:05:09-03:00',
          },
        ]),
    })
    await abrirConvites(api)
    await screen.findByTestId(`convite-${ID}`)
    expect(quantos(api, rota)).toBe(0)

    await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }))
    expect(await screen.findByText('Convite revogado')).toBeOnTheScreen()
    expect(historicoNaTela(`convite-historico-${ID}`)).toEqual([
      'Convite revogado, Sistema',
      'Convite gerado, Carla Admin',
    ])
    expect(screen.getByText('11/12/2026 09:00')).toBeOnTheScreen()
    expect(screen.getByText('10/12/2026 14:05')).toBeOnTheScreen()
  })
})
