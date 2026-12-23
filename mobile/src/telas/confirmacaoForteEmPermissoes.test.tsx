// Na tela de permissões, a recusa da confirmação do aparelho é anunciada por leitor de tela (ADR-027).
import { act, fireEvent, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { json, semConteudo } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirPermissoes,
  apiDasConcessoes,
  CONCEDER,
  concessao,
  CONCESSOES,
  rotaDeRevogar,
} from '@/test/permissoesFalsas'
import { definirNivel, NIVEL } from '@/test/protecaoFalsa'
import { definirRede } from '@/test/redeFalsa'
import { quantos } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const SEM_BLOQUEIO = 'Configure um bloqueio de tela para fazer isto.'
const CONCEDIDA = concessao(1)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
  jest.spyOn(Alert, 'alert').mockImplementation((_titulo, _mensagem, botoes) => {
    botoes?.find((botao) => botao.style === 'destructive')?.onPress?.()
  })
  definirNivel(NIVEL.NENHUM)
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function escolher(seletor: string, opcao: string) {
  await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${seletor}, `) }))
  await fireEvent.press(await screen.findByRole('radio', { name: opcao }))
}

async function recusada() {
  expect(await screen.findByRole('alert')).toHaveTextContent(SEM_BLOQUEIO)
}

describe('recusa da confirmação em permissões', () => {
  it('ao conceder, é anunciada e nada é enviado', async () => {
    const api = apiDasConcessoes({ [CONCEDER]: semConteudo })
    await abrirPermissoes(api)
    await screen.findByText('Muda cores e escudo.')
    await escolher('Permissão', 'Gerenciar a marca')
    await escolher('Cargo', 'Tesoureiro')

    await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Conceder' })))

    await recusada()
    expect(quantos(api, CONCEDER)).toBe(0)
  })

  it('ao revogar, é anunciada e nada é enviado', async () => {
    const api = apiDasConcessoes({
      [CONCESSOES]: () => json(200, [CONCEDIDA]),
      [rotaDeRevogar(CONCEDIDA.id)]: semConteudo,
    })
    await abrirPermissoes(api)

    await fireEvent.press(await screen.findByRole('button', { name: 'Revogar' }))

    await recusada()
    expect(quantos(api, rotaDeRevogar(CONCEDIDA.id))).toBe(0)
  })
})
