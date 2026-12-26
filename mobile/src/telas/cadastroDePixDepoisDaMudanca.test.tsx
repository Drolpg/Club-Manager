// O cadastro de uma chave Pix cai, talvez já gravado, e a pessoa muda outra chave antes de reenviá-lo. Com a
// mudança aceita, o reenvio é um pedido novo: a resposta guardada diria que a do cadastro é a padrão, e a
// cobrança seguinte usaria a outra (ADR-030).
import { act, fireEvent, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  abrirCatalogo,
  apiDosCatalogos,
  CADASTRAR_CHAVE_PIX,
  chavePix,
  CHAVES_PIX,
  idDoCatalogo,
  listaDe,
  rotaDaChavePix,
} from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { quantos } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }))
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ID = idDoCatalogo(2)
const cair: Responder = () => {
  throw new TypeError('Network request failed')
}

type Acao = Parameters<typeof rotaDaChavePix>[1]
const MUDANCAS: [acao: Acao, botao: string][] = [
  ['marcar-padrao', 'Marcar padrão'],
  ['editar', 'Salvar chave'],
  ['desativar', 'Desativar'],
  ['reativar', 'Reativar'],
]

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  // Toda confirmação é aceita na hora.
  jest.spyOn(Alert, 'alert').mockImplementation((_titulo, _texto, botoes) => botoes?.at(-1)?.onPress?.())
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function tocar(nome: string) {
  await fireEvent.press(await screen.findByRole('button', { name: nome }))
  await act(async () => void (await jest.advanceTimersByTimeAsync(50)))
}

/** O cadastro cai, `noMeio` acontece e o formulário é reenviado sem mudar nada: as chaves dos dois envios. */
async function chavesDoCadastro(acao: Acao, resposta: Responder, noMeio: () => Promise<void>) {
  const chaves: (string | null)[] = []
  const api = apiDosCatalogos({
    [CHAVES_PIX]: listaDe(chavePix(2, { ativa: acao !== 'reativar' })),
    [CADASTRAR_CHAVE_PIX]: (pedido) => {
      chaves.push(pedido.headers.get('Idempotency-Key'))
      return chaves.length === 1 ? cair(pedido) : json(201, chavePix(1, { padrao: true }))
    },
    [rotaDaChavePix(ID, acao)]: resposta,
  })
  await abrirCatalogo(api, '/chaves-pix', 'Chaves Pix')
  await screen.findByText(/pix2@clube/)
  await fireEvent.changeText(screen.getByLabelText('Chave'), 'pix1@clube.example')
  await fireEvent.changeText(screen.getByLabelText('Nome do recebedor'), 'Clube Exemplo')
  await fireEvent.changeText(screen.getByLabelText('Cidade'), 'Curitiba')
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Definir como chave padrão' }))

  await tocar('Cadastrar chave Pix')
  await screen.findByText(/ele não se repete/)
  await noMeio()
  await tocar('Cadastrar chave Pix')

  expect(chaves).toHaveLength(2)
  expect(chaves.every(Boolean)).toBe(true)
  return { chaves, mudancas: quantos(api, rotaDaChavePix(ID, acao)) }
}

async function mudar(acao: Acao, botao: string) {
  if (acao === 'editar') await tocar('Editar')
  await tocar(botao)
}

it.each(MUDANCAS)('%s aceito: o cadastro reenviado leva chave nova', async (acao, botao) => {
  const aceita = () => json(200, chavePix(2))

  const { chaves, mudancas } = await chavesDoCadastro(acao, aceita, () => mudar(acao, botao))

  expect(mudancas).toBe(1)
  expect(chaves[1]).not.toBe(chaves[0])
})

it.each(MUDANCAS)('%s recusado: o cadastro reenviado repete a chave', async (acao, botao) => {
  const recusada = erroDaApi(422, 'CHAVE_PIX_INATIVA')

  const { chaves, mudancas } = await chavesDoCadastro(acao, recusada, () => mudar(acao, botao))

  expect(mudancas).toBe(1)
  expect(chaves[1]).toBe(chaves[0])
})

it('mudança sem resposta: o cadastro reenviado repete a chave', async () => {
  const { chaves, mudancas } = await chavesDoCadastro('marcar-padrao', cair, () =>
    mudar('marcar-padrao', 'Marcar padrão'),
  )

  expect(mudancas).toBe(1)
  expect(chaves[1]).toBe(chaves[0])
})

it('sem mudança no meio, o cadastro reenviado repete a chave', async () => {
  const { chaves } = await chavesDoCadastro('marcar-padrao', cair, async () => {})

  expect(chaves[1]).toBe(chaves[0])
})
