// Uma chave por intenção de envio: quem não sabe se gravou repete a chave, e a API devolve o registro já
// criado em vez de criar outro (ADR-030).
import { renderHook } from '@testing-library/react-native'

import { ErroDaApi, erroDeRede } from '@/api/erros'

import { useChaveDeEnvio } from './useChaveDeEnvio'

let mockGeradas = 0
jest.mock('expo-crypto', () => ({ randomUUID: () => `chave-${++mockGeradas}` }))

beforeEach(() => {
  mockGeradas = 0
})

const CONTEUDO = ['cobranca', { valor: '150.00', comprovante: { uri: 'file:///envios/a.jpg' } }]

async function comGuardador() {
  const { result } = await renderHook(() => useChaveDeEnvio())
  const usadas: string[] = []
  const enviar = async (conteudo: unknown[], falha?: unknown) =>
    result.current(conteudo, async (cabecalho) => {
      usadas.push(cabecalho['Idempotency-Key'])
      if (falha) throw falha
      return 'criado'
    })
  const falhar = (conteudo: unknown[], falha: unknown) =>
    expect(enviar(conteudo, falha)).rejects.toBeInstanceOf(Error)
  return { enviar, falhar, usadas }
}

it('devolve o que o envio devolveu', async () => {
  const { enviar } = await comGuardador()

  await expect(enviar(CONTEUDO)).resolves.toBe('criado')
})

it.each([
  ['a conexão cai', erroDeRede()],
  ['a API dá 500', new ErroDaApi(500, 'INTERNAL_ERROR', 'Erro interno.')],
  ['a resposta não tem o envelope da API', new ErroDaApi(404, 'UNEXPECTED_RESPONSE', 'Inesperada.')],
  ['algo falha no próprio app', new Error('falha')],
])('repete a chave quando %s e o conteúdo é igual', async (_caso, falha) => {
  const { enviar, falhar, usadas } = await comGuardador()

  await falhar(CONTEUDO, falha)
  await falhar(CONTEUDO, falha)
  await enviar(structuredClone(CONTEUDO))

  expect(usadas).toEqual(['chave-1', 'chave-1', 'chave-1'])
})

it('a queda vira um erro próprio, que diz que tentar de novo não repete o envio', async () => {
  const { enviar } = await comGuardador()

  await expect(enviar(CONTEUDO, erroDeRede())).rejects.toMatchObject({
    status: 0,
    codigo: 'ENVIO_SEM_RESPOSTA',
  })
})

it('os outros erros sobem como vieram', async () => {
  const { enviar } = await comGuardador()

  for (const falha of [
    new ErroDaApi(500, 'INTERNAL_ERROR', 'Erro interno.'),
    new ErroDaApi(422, 'VALOR_INVALIDO', 'Recusado.'),
    new ErroDaApi(0, 'SESSAO_TROCADA', 'A sessão mudou.'),
  ]) {
    await expect(enviar(CONTEUDO, falha)).rejects.toBe(falha)
  }
})

it('troca a chave depois de um sucesso: o mesmo conteúdo é outro registro', async () => {
  const { enviar, usadas } = await comGuardador()

  await enviar(CONTEUDO)
  await enviar(CONTEUDO)

  expect(usadas).toEqual(['chave-1', 'chave-2'])
})

it.each([
  [400, 'VALIDATION_ERROR'],
  [403, 'PERMISSION_DENIED'],
  [409, 'CHAVE_DE_IDEMPOTENCIA_REUTILIZADA'],
  [409, 'ENVIO_JA_REGISTRADO'],
  [422, 'VALOR_INVALIDO'],
])('troca a chave depois da recusa %i %s', async (status, codigo) => {
  const { enviar, falhar, usadas } = await comGuardador()

  await falhar(CONTEUDO, new ErroDaApi(status, codigo, 'Recusado.'))
  await enviar(CONTEUDO)

  expect(usadas).toEqual(['chave-1', 'chave-2'])
})

it.each([
  ['um campo', ['cobranca', { valor: '151.00', comprovante: { uri: 'file:///envios/a.jpg' } }]],
  ['o arquivo', ['cobranca', { valor: '150.00', comprovante: { uri: 'file:///envios/b.jpg' } }]],
  ['a rota', ['lote', { valor: '150.00', comprovante: { uri: 'file:///envios/a.jpg' } }]],
])('troca a chave quando muda %s depois da queda', async (_caso, outro) => {
  const { enviar, falhar, usadas } = await comGuardador()

  await falhar(CONTEUDO, erroDeRede())
  await enviar(outro)

  expect(usadas).toEqual(['chave-1', 'chave-2'])
})

it('o fim de um envio antigo não solta a chave do envio seguinte', async () => {
  const { result } = await renderHook(() => useChaveDeEnvio())
  const usadas: string[] = []
  let terminarAntigo = () => {}
  const antigo = result.current(['antigo'], () => new Promise<void>((resolver) => (terminarAntigo = resolver)))
  const cair = result.current(['novo'], async (cabecalho) => {
    usadas.push(cabecalho['Idempotency-Key'])
    throw erroDeRede()
  })
  await expect(cair).rejects.toBeInstanceOf(ErroDaApi)
  terminarAntigo()
  await antigo

  await result.current(['novo'], async (cabecalho) => usadas.push(cabecalho['Idempotency-Key']))

  expect(usadas).toEqual(['chave-2', 'chave-2'])
})
