import { afterEach, describe, expect, it, vi } from 'vitest'
import { acesso } from './api/acesso'
import { criarGuardador, type GuardadorDeChave } from './api/chaveDeEnvio'
import { comunicacao } from './api/comunicacao'
import { eventos } from './api/eventos'
import { financeiro } from './api/financeiro'
import { marcaApi } from './api/marca'
import { pedidosDeRelatorio } from './api/relatorios'

// ADR-030: toda rota que a API protege da repetição, e que o site usa, manda a chave. A lista vem do contrato:
// uma rota protegida nova falha aqui até ganhar o caso dela.

type Enviar = (chave: GuardadorDeChave) => Promise<unknown>

const FOTO = new File(['bytes'], 'nota.png', { type: 'image/png' })
const COMUNICADO = { titulo: 'Título', texto: 'Texto', documentos_ids: [] }
const EVENTO = {} as Parameters<typeof eventos.propor>[1]
const ENTRADA = {
  categoria_id: 'c-1',
  valor: '10.00',
  data: '2026-11-10',
  origem: 'Rifa',
  evidencia_texto: 'Pix',
}
const PIX = { tipo: 'EMAIL', chave: 'pix@example.org', nome_recebedor: 'Clube', cidade: 'Curitiba' } as const
const ITENS = [{ descricao: 'Bolas', valor: '10.00' }]
const F = '/api/v1/financeiro'
const C = '/api/v1/comunicacao'

const CASOS: [rota: string, enviar: Enviar][] = [
  ['/api/v1/acesso/convites/', (chave) => acesso.gerarConvite(chave)],
  [`${C}/comentarios/{comentario_id}/editar/`, (chave) => comunicacao.editarComentario(chave, 'id', 'Texto')],
  [`${C}/comunicados/`, (chave) => comunicacao.publicar(chave, { tipo: 'COMUNICADO', ...COMUNICADO })],
  [`${C}/comunicados/{comunicado_id}/comentarios/`, (chave) => comunicacao.comentar(chave, 'id', 'Texto')],
  [`${C}/comunicados/{comunicado_id}/editar/`, (chave) => comunicacao.editar(chave, 'id', COMUNICADO)],
  [`${C}/comunicados/{comunicado_id}/reacao/`, (chave) => comunicacao.reagir(chave, 'id', 'CIENTE', null)],
  [
    `${C}/documentos/`,
    (chave) =>
      comunicacao.enviarDocumento(chave, { titulo: 'T', descricao: '', categoria_id: '', arquivo: FOTO }),
  ],
  [
    `${C}/documentos/{documento_id}/versoes/`,
    (chave) => comunicacao.novaVersao(chave, 'id', { motivo: 'Correção', arquivo: FOTO }),
  ],
  [
    `${C}/documentos/atas/`,
    (chave) =>
      comunicacao.registrarAta(chave, { titulo: 'T', descricao: '', data_da_reuniao: '', arquivo: FOTO }),
  ],
  ['/api/v1/eventos/', (chave) => eventos.propor(chave, EVENTO)],
  ['/api/v1/eventos/{evento_id}/editar/', (chave) => eventos.editar(chave, 'id', { ...EVENTO, justificativa: '' })],
  [`${F}/chaves-pix/`, (chave) => financeiro.criarChavePix(chave, { ...PIX, padrao: false })],
  [`${F}/cotacoes/`, (chave) => financeiro.enviarCotacao(chave, FOTO)],
  [`${F}/entradas/`, (chave) => financeiro.registrarEntrada(chave, { ...ENTRADA, comprovante: null })],
  [`${F}/entradas/`, (chave) => financeiro.registrarEntrada(chave, { ...ENTRADA, comprovante: FOTO })],
  [
    `${F}/gastos/`,
    (chave) =>
      financeiro.abrirGasto(chave, { descricao: 'Bolas', categoria_id: 'c-1', setor_id: 's-1', itens: ITENS }),
  ],
  [`${F}/saidas/{saida_id}/complementos/`, (chave) => financeiro.pedirComplemento(chave, 'id', { itens: ITENS })],
  [`${F}/saidas/{saida_id}/devolucoes/`, (chave) => financeiro.devolverSobra(chave, 'id', { valor: '10.00' })],
  [
    `${F}/saidas/{saida_id}/devolucoes/`,
    (chave) => financeiro.devolverSobra(chave, 'id', { valor: '10.00', comprovante: FOTO }),
  ],
  ['/api/v1/marca/ativos/', (chave) => marcaApi.enviarAtivo(chave, 'ESCUDO', FOTO)],
  [
    '/api/v1/relatorios/pedidos/',
    (chave) =>
      pedidosDeRelatorio.pedir(chave, { tipo: 'financeiro' } as Parameters<typeof pedidosDeRelatorio.pedir>[1]),
  ],
]

// O site abre o gasto e o evento pelas rotas próprias, e pede o relatório de novo com um pedido novo.
const O_SITE_NAO_USA = ['/api/v1/aprovacoes/solicitacoes/', '/api/v1/relatorios/pedidos/{pedido_id}/repetir/']

// Ainda sem chave: as telas delas estão em outra frente. A lista precisa ficar vazia e sair daqui.
const PENDENTES: [rota: string, enviar: () => Promise<unknown>][] = [
  [`${F}/cobrancas/`, () => financeiro.criarCobranca({} as never)],
  [`${F}/cobrancas/lote/`, () => financeiro.criarCobrancasEmLote({} as never)],
  [`${F}/recorrencias/`, () => financeiro.criarRecorrencia({} as never)],
  [`${F}/suspensoes/`, () => financeiro.criarSuspensao({} as never)],
]

const { readFileSync, readdirSync } = await vi.importActual<{
  readFileSync: (caminho: string, codificacao: 'utf8') => string
  readdirSync: (caminho: string) => string[]
}>('node:fs')

/** As rotas do contrato em que o cabeçalho da chave é declarado. */
function protegidasNoContrato(): string[] {
  const rotas: string[] = []
  let rota = ''
  for (const linha of readFileSync('../backend/openapi.yaml', 'utf8').split('\n')) {
    rota = /^ {2}(\/api\/\S+):/.exec(linha)?.[1] ?? rota
    if (/name: Idempotency-Key/.test(linha)) rotas.push(rota)
  }
  return rotas
}

const codigoDasChamadas = readdirSync('src/api')
  .filter((nome) => !nome.includes('.test.'))
  .map((nome) => readFileSync(`src/api/${nome}`, 'utf8'))
  .join('\n')

describe('rotas protegidas da repetição', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('cada uma do contrato tem um caso, está pendente ou o site não a usa', () => {
    const comCaso = [...new Set(CASOS.map(([rota]) => rota))]
    const pendentes = PENDENTES.map(([rota]) => rota)

    expect([...comCaso, ...O_SITE_NAO_USA, ...pendentes].sort()).toEqual(protegidasNoContrato().sort())
  })

  it('as que o site não usa não aparecem nas chamadas', () => {
    expect(codigoDasChamadas).not.toMatch(/\/repetir\//)
    expect(codigoDasChamadas).not.toMatch(/apiPost\w*(<[^>]*>)?\([^)]*\/solicitacoes\/`/)
  })

  it.each(CASOS)('%s: a queda repete a chave, e o sucesso a troca', async (rota, enviar) => {
    const chaves: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        expect(url).toBe(rota.replace(/\{[^}]+\}/g, 'id'))
        chaves.push((init.headers as Record<string, string>)['Idempotency-Key'])
        if (chaves.length === 1) throw new TypeError('Failed to fetch')
        return new Response('{}', { status: 201 })
      }),
    )
    const guardador = criarGuardador()

    await expect(enviar(guardador)).rejects.toMatchObject({ code: 'ENVIO_SEM_RESPOSTA' })
    await enviar(guardador)
    await enviar(guardador)

    expect(chaves[0]).toMatch(/^[0-9a-f-]{36}$/)
    expect(chaves[1]).toBe(chaves[0])
    expect(chaves[2]).not.toBe(chaves[0])
  })

  it.each(PENDENTES)('%s segue pendente: sem chave e com o texto de antes', async (rota, enviar) => {
    const fetchFalso = vi.fn(async (_url: string, _init: RequestInit) => {
      throw new TypeError('Failed to fetch')
    })
    vi.stubGlobal('fetch', fetchFalso)

    await expect(enviar()).rejects.toMatchObject({ code: 'NETWORK_ERROR' })

    const [url, init] = fetchFalso.mock.calls[0]
    expect(url).toBe(rota)
    // Falhou aqui? A rota ganhou a chave: passe-a para os casos e tire-a dos pendentes.
    expect(init.headers).not.toHaveProperty('Idempotency-Key')
  })

  it('a reação que a tela mostra faz parte do envio: retirá-la não é repetir o toque que a marcou', async () => {
    const chaves: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        chaves.push((init.headers as Record<string, string>)['Idempotency-Key'])
        throw new TypeError('Failed to fetch')
      }),
    )
    const guardador = criarGuardador()
    const reagir = (atual: 'CIENTE' | null) =>
      comunicacao.reagir(guardador, 'id', 'CIENTE', atual).catch(() => undefined)

    await reagir(null)
    await reagir(null)
    await reagir('CIENTE')

    expect(chaves[1]).toBe(chaves[0])
    expect(chaves[2]).not.toBe(chaves[0])
  })
})
