import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { historicoNaTela } from '@/test/historicoNaTela'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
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
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const ID = idDoUsuario(1)
const HISTORICO = rotaDoHistoricoDoUsuario(ID)

const registro = (acao: string, ator: string | null, criado_em: string) => ({
  acao,
  ator: ator ? { id: idDoUsuario(9), nome: ator } : null,
  criado_em,
  justificativa: null,
})

const REGISTROS = [
  registro('USUARIO_DESATIVADO', 'Carla Admin', '2026-12-12T10:30:00-03:00'),
  registro('PAPEL_DE_ADMIN_DADO', 'Carla Admin', '2026-12-11T09:00:00-03:00'),
  registro('ADMIN_CRIADO_POR_COMANDO', null, '2026-12-01T08:00:00-03:00'),
]

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrir(extras: Parameters<typeof apiDaAdministracao>[1] = {}) {
  const api = apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
    [HISTORICO]: () => json(200, REGISTROS),
    ...extras,
  })
  await abrirUsuario(api, ID)
  await screen.findByRole('header', { name: 'Diego Lima' })
  return api
}

const verHistorico = () => fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }))

describe('histórico do usuário (RF-169)', () => {
  it('só é pedido em "Ver histórico" e usa os rótulos do site, com quem fez e quando', async () => {
    const api = await abrir()
    expect(quantos(api, HISTORICO)).toBe(0)

    await verHistorico()

    expect(await screen.findByText('Desativado')).toBeOnTheScreen()
    expect(screen.getByText('12/12/2026 10:30')).toBeOnTheScreen()
    expect(historicoNaTela('usuario-historico')).toEqual([
      'Desativado, Carla Admin',
      'Papel de admin dado, Carla Admin',
      'Admin criado no servidor, Sistema',
    ])
    expect(quantos(api, HISTORICO)).toBe(1)
  })

  it('as correções da conta têm nome, e não código', async () => {
    const acoes = [
      ['NOME_CORRIGIDO', 'Nome corrigido'],
      ['TROCA_DE_EMAIL_PEDIDA', 'Troca de e-mail pedida'],
      ['TROCA_DE_EMAIL_PELO_SERVIDOR', 'Troca de e-mail pedida no servidor'],
      ['EMAIL_ALTERADO', 'E-mail alterado'],
    ] as const
    await abrir({
      [HISTORICO]: () =>
        json(
          200,
          acoes.map(([codigo], hora) => registro(codigo, 'Carla Admin', `2026-12-12T1${hora}:00:00-03:00`)),
        ),
    })

    await verHistorico()

    await screen.findByText('12/12/2026 10:00')
    expect(historicoNaTela('usuario-historico')).toEqual(acoes.map(([, rotulo]) => `${rotulo}, Carla Admin`))
  })

  it('as ações de cadastro, senha, telefone, consulta e convite têm nome, e não código', async () => {
    const acoes = [
      ['CADASTRO_CONCLUIDO', 'Cadastro concluído'],
      ['SENHA_REDEFINIDA', 'Senha redefinida'],
      ['TELEFONE_ALTERADO', 'Telefone alterado'],
      ['PERFIL_CONSULTADO', 'Perfil consultado'],
      ['CONVITE_USADO', 'Convite usado'],
    ] as const
    await abrir({
      [HISTORICO]: () =>
        json(
          200,
          acoes.map(([codigo], hora) => registro(codigo, 'Carla Admin', `2026-12-12T1${hora}:00:00-03:00`)),
        ),
    })

    await verHistorico()

    await screen.findByText('12/12/2026 10:00')
    expect(historicoNaTela('usuario-historico')).toEqual(acoes.map(([, rotulo]) => `${rotulo}, Carla Admin`))
  })

  it('depois de uma ação, o histórico aberto é pedido de novo', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    const rota = rotaDaAcaoNoUsuario(ID, 'desativar')
    const inativo = usuarioDoAdmin(1, { situacao: 'INATIVO', acoes: ['reativar'] })
    const api = await abrir({ [rota]: () => json(200, inativo) })
    await verHistorico()
    await screen.findByText('Desativado')

    api.rotas[USUARIOS] = listaDeUsuarios(inativo)
    await fireEvent.press(screen.getByRole('button', { name: 'Desativar' }))
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())

    await waitFor(() => expect(quantos(api, HISTORICO)).toBe(2))
  })

  it('a falha mostra o erro e "Tentar de novo"', async () => {
    const api = await abrir({ [HISTORICO]: erroDaApi(500, 'FALHA_DE_TESTE', 'Sem histórico agora.') })
    await verHistorico()
    // A lista de aparelhos, sem rota aqui, tem o próprio "Tentar de novo".
    expect(await screen.findByText('Sem histórico agora.')).toBeOnTheScreen()
    api.rotas[HISTORICO] = () => json(200, REGISTROS)
    await fireEvent.press(screen.getAllByRole('button', { name: 'Tentar de novo' }).at(-1)!)
    expect(await screen.findByText('Desativado')).toBeOnTheScreen()
  })
})
