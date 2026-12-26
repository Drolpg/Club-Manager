// Dois envios diferentes caem, e a pessoa volta ao primeiro. Nas rotas que criam, ele repete a chave, para
// não nascer em dobro. Nas que mudam o que já existe, leva chave nova: com a antiga, a API devolveria a
// resposta guardada sem executar, e o segundo conteúdo continuaria valendo (ADR-030).
import { act, renderHook } from '@testing-library/react-native'

import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useComandosDeChavePix } from '@/catalogos/comandos'
import {
  useComentar,
  useEditarComentario,
  useEditarComunicado,
  usePublicar,
  useReagir,
} from '@/comunicados/comandos'
import { useNovaVersao } from '@/documentos/comandos'
import { useEditar } from '@/eventos/comandos'
import { apiFalsa } from '@/test/apiFalsa'
import { criarProvedores } from '@/test/provedores'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }))
jest.mock('@/arquivos/comprovantes', () => ({
  ...jest.requireActual('@/arquivos/comprovantes'),
  parteDoComprovante: () => 'parte do arquivo',
}))

const ID = '0190d000-0000-7000-8000-0000000000a1'
const EDICAO = { texto: 'Texto', documentosIds: [] }
const PUBLICACAO = { ...EDICAO, tipo: 'COMUNICADO' }
const PDF: ComprovanteEscolhido = { uri: 'file:///envios/a.pdf', nome: 'a.pdf', mime: 'application/pdf' }

type Usar = () => (dados: never) => Promise<unknown>
type Caso = [nome: string, usar: Usar, primeiro: unknown, segundo: unknown]

const MUDAM: Caso[] = [
  [
    'editar comunicado',
    () => useEditarComunicado(ID).mutateAsync,
    { ...EDICAO, titulo: 'A' },
    { ...EDICAO, titulo: 'B' },
  ],
  ['editar comentário', () => useEditarComentario(ID, ID).mutateAsync, 'A', 'B'],
  [
    'editar evento',
    () => useEditar(ID).mutateAsync,
    { corpo: { titulo: 'A' }, justificativa: 'Mudou' },
    { corpo: { titulo: 'B' }, justificativa: 'Mudou' },
  ],
  ['reagir', () => useReagir(ID, null).mutateAsync, 'CIENTE', 'CURTIR'],
  // A chave nova tira a marca de padrão da anterior.
  [
    'cadastrar chave Pix padrão',
    () => {
      const { cadastrar } = useComandosDeChavePix()
      return (chave: string) =>
        cadastrar({ tipo: 'EMAIL', chave, nome_recebedor: 'Clube', cidade: 'Recife' }, true)
    },
    'a@example.org',
    'b@example.org',
  ],
  // A versão nova vira a vigente do documento.
  [
    'enviar nova versão',
    () => useNovaVersao(ID).mutateAsync,
    { motivo: 'A', arquivo: PDF },
    { motivo: 'B', arquivo: PDF },
  ],
]

const CRIAM: Caso[] = [
  [
    'publicar comunicado',
    () => usePublicar().mutateAsync,
    { ...PUBLICACAO, titulo: 'A' },
    { ...PUBLICACAO, titulo: 'B' },
  ],
  ['comentar', () => useComentar(ID).mutateAsync, 'A', 'B'],
]

/** As chaves de cada envio, na ordem, com a conexão caindo em todos. */
async function chavesComQueda(usar: Usar, conteudos: unknown[]): Promise<(string | null)[]> {
  const chaves: (string | null)[] = []
  const api = apiFalsa()
  api.fetch.mockImplementation(async (pedido: Request) => {
    if (pedido.method === 'POST') chaves.push(pedido.headers.get('Idempotency-Key'))
    throw new TypeError('Network request failed')
  })
  const { Provedores } = criarProvedores(api)
  const { result } = await renderHook(usar, { wrapper: Provedores })
  for (const conteudo of conteudos) {
    await act(async () => {
      await expect(result.current(conteudo as never)).rejects.toMatchObject({ codigo: 'ENVIO_SEM_RESPOSTA' })
    })
  }
  expect(chaves).toHaveLength(conteudos.length)
  expect(chaves.every(Boolean)).toBe(true)
  return chaves
}

it.each(MUDAM)('%s: a volta ao primeiro conteúdo leva chave nova', async (_nome, usar, primeiro, segundo) => {
  const chaves = await chavesComQueda(usar, [primeiro, segundo, primeiro])

  expect(new Set(chaves).size).toBe(3)
})

it.each(MUDAM)('%s: a queda com o mesmo conteúdo repete a chave', async (_nome, usar, primeiro) => {
  const chaves = await chavesComQueda(usar, [primeiro, primeiro])

  expect(chaves[1]).toBe(chaves[0])
})

it.each(MUDAM)('%s: repetir o último envio repete a chave dele', async (_nome, usar, primeiro, segundo) => {
  const chaves = await chavesComQueda(usar, [primeiro, segundo, segundo])

  expect(chaves[1]).not.toBe(chaves[0])
  expect(chaves[2]).toBe(chaves[1])
})

it.each(CRIAM)('%s: a volta ao primeiro repete a chave dele', async (_nome, usar, primeiro, segundo) => {
  const chaves = await chavesComQueda(usar, [primeiro, segundo, primeiro])

  expect(chaves[1]).not.toBe(chaves[0])
  expect(chaves[2]).toBe(chaves[0])
})
