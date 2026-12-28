import { afterEach, describe, expect, it, vi } from 'vitest'
import { acesso } from './api/acesso'
import { aplicativo } from './api/aplicativo'
import { criarGuardador, type GuardadorDeChave } from './api/chaveDeEnvio'
import { comunicacao } from './api/comunicacao'
import { eventos } from './api/eventos'
import { financeiro } from './api/financeiro'
import { marcaApi } from './api/marca'
import { pedidosDeRelatorio } from './api/relatorios'

// ADR-030: toda rota que a API protege da repetição, e que o site usa, manda a chave. A lista vem do
// contrato: uma rota protegida nova falha aqui até ganhar o caso dela.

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
  ['/api/v1/aplicativo/versoes/', (chave) => aplicativo.publicar(chave, FOTO, 'Melhorias.')],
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
  [
    '/api/v1/eventos/{evento_id}/editar/',
    (chave) => eventos.editar(chave, 'id', { ...EVENTO, justificativa: '' }),
  ],
  [`${F}/chaves-pix/`, (chave) => financeiro.criarChavePix(chave, { ...PIX, padrao: false })],
  [`${F}/cobrancas/`, (chave) => financeiro.criarCobranca(chave, {} as never)],
  [`${F}/cobrancas/lote/`, (chave) => financeiro.criarCobrancasEmLote(chave, {} as never)],
  [`${F}/recorrencias/`, (chave) => financeiro.criarRecorrencia(chave, {} as never)],
  [`${F}/suspensoes/`, (chave) => financeiro.criarSuspensao(chave, {} as never)],
  [`${F}/cotacoes/`, (chave) => financeiro.enviarCotacao(chave, FOTO)],
  [`${F}/entradas/`, (chave) => financeiro.registrarEntrada(chave, { ...ENTRADA, comprovante: null })],
  [`${F}/entradas/`, (chave) => financeiro.registrarEntrada(chave, { ...ENTRADA, comprovante: FOTO })],
  [
    `${F}/gastos/`,
    (chave) =>
      financeiro.abrirGasto(chave, {
        descricao: 'Bolas',
        categoria_id: 'c-1',
        setor_id: 's-1',
        itens: ITENS,
      }),
  ],
  [
    `${F}/saidas/{saida_id}/complementos/`,
    (chave) => financeiro.pedirComplemento(chave, 'id', { itens: ITENS }),
  ],
  [
    `${F}/saidas/{saida_id}/devolucoes/`,
    (chave) => financeiro.devolverSobra(chave, 'id', { valor: '10.00' }),
  ],
  [
    `${F}/saidas/{saida_id}/devolucoes/`,
    (chave) => financeiro.devolverSobra(chave, 'id', { valor: '10.00', comprovante: FOTO }),
  ],
  ['/api/v1/marca/ativos/', (chave) => marcaApi.enviarAtivo(chave, 'ESCUDO', FOTO)],
  [
    '/api/v1/marca/estilos/',
    (chave) => marcaApi.criarEstilo(chave, { nome: 'Copa', base: 'claro', cor: '#0369A1' }),
  ],
  [
    '/api/v1/relatorios/pedidos/',
    (chave) =>
      pedidosDeRelatorio.pedir(chave, {
        tipo: 'financeiro',
      } as Parameters<typeof pedidosDeRelatorio.pedir>[1]),
  ],
]

// O site abre o gasto e o evento pelas rotas próprias, e pede o relatório de novo com um pedido novo.
const O_SITE_NAO_USA = ['/api/v1/aprovacoes/solicitacoes/', '/api/v1/relatorios/pedidos/{pedido_id}/repetir/']

const { readFileSync, readdirSync } = await vi.importActual<{
  readFileSync: (caminho: string, codificacao: 'utf8') => string
  readdirSync: (caminho: string, opcoes?: { recursive: boolean }) => string[]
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

const arquivosDasChamadas = readdirSync('src/api')
  .filter((nome) => !nome.includes('.test.'))
  .map((nome) => readFileSync(`src/api/${nome}`, 'utf8'))
const codigoDasChamadas = arquivosDasChamadas.join('\n')

/** As rotas de `apiPost` e `apiPostForm`, que não mandam a chave, com `{}` no lugar de cada variável. */
function rotasSemChave(codigo: string): string[] {
  const base = /const base = ['"]([^'"]+)['"]/.exec(codigo)?.[1] ?? ''
  const chamadas = codigo.matchAll(/\bapiPost(?:Form)?(?:<[^(]*>)?\(\s*[`'"]([^`'"]+)[`'"]/g)
  return Array.from(
    chamadas,
    ([, rota]) => `/api/v1${rota.replace('${base}', base).replace(/\$\{[^}]*\}/g, '{}')}`,
  )
}

describe('rotas protegidas da repetição', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('cada uma do contrato tem um caso, ou o site não a usa', () => {
    const comCaso = [...new Set(CASOS.map(([rota]) => rota))]

    expect([...comCaso, ...O_SITE_NAO_USA].sort()).toEqual(protegidasNoContrato().sort())
  })

  it('nenhuma sai pelo `apiPost` ou pelo `apiPostForm` comum', () => {
    const semChave = arquivosDasChamadas.flatMap(rotasSemChave)
    const protegidas = protegidasNoContrato().map((rota) => rota.replace(/\{[^}]+\}/g, '{}'))

    expect(semChave.filter((rota) => protegidas.includes(rota))).toEqual([])
    // Toda chamada foi lida: uma escrita de outro jeito passaria sem ser conferida.
    expect(semChave).toHaveLength(codigoDasChamadas.match(/\bapiPost(Form)?[<(]/g)?.length ?? 0)
  })

  it.each([
    ['simples', "const base = '/financeiro'\napiPost(`${base}/entradas/`, dados)"],
    ['duplas na base', 'const base = "/financeiro"\napiPost(`${base}/entradas/`, dados)'],
    ['duplas na rota', 'apiPostForm<Entrada>("/financeiro/entradas/", dados)'],
  ])('a leitura das chamadas entende aspas %s', (_caso, codigo) => {
    expect(rotasSemChave(codigo)).toEqual([`${F}/entradas/`])
  })

  it('só o `client.ts` chama o `fetch`: fora dele, um pedido sairia sem ser conferido', () => {
    const arquivos = readdirSync('src', { recursive: true })
      .map((nome) => nome.replaceAll('\\', '/'))
      .filter((nome) => /\.tsx?$/.test(nome) && !nome.includes('.test.') && !nome.startsWith('test/'))

    const comFetch = arquivos.filter((nome) => /\bfetch\s*\(/.test(readFileSync(`src/${nome}`, 'utf8')))

    expect(comFetch).toEqual(['api/client.ts'])
  })

  it('as que o site não usa não aparecem nas chamadas', () => {
    expect(codigoDasChamadas).not.toMatch(/\/repetir\//)
    expect(codigoDasChamadas).not.toMatch(/apiPost\w*(<[^>]*>)?\([^)]*\/solicitacoes\/`/)
  })

  it.each(CASOS)('%s: já sai com a chave, a queda a repete e o sucesso a troca', async (rota, enviar) => {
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

  /** Falha cada envio como pedido e devolve as chaves que saíram. */
  async function chavesDe(falhas: ('queda' | 401 | 400)[], envios: Enviar[]): Promise<string[]> {
    const chaves: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        chaves.push((init.headers as Record<string, string>)['Idempotency-Key'])
        const falha = falhas.shift() ?? 'queda'
        if (falha === 'queda') throw new TypeError('Failed to fetch')
        return new Response(JSON.stringify({ error: { code: 'RECUSADO', message: 'm' } }), { status: falha })
      }),
    )
    const guardador = criarGuardador()
    for (const enviar of envios) await enviar(guardador).catch(() => undefined)
    return chaves
  }

  // Repetir a chave de A depois de B gravado devolveria a resposta de A, e o servidor ficaria com B.
  const MUDAM_O_QUE_EXISTE: [rota: string, a: Enviar, b: Enviar][] = [
    [
      `${C}/comentarios/{comentario_id}/editar/`,
      (chave) => comunicacao.editarComentario(chave, 'id', 'A'),
      (chave) => comunicacao.editarComentario(chave, 'id', 'B'),
    ],
    [
      `${C}/comunicados/{comunicado_id}/editar/`,
      (chave) => comunicacao.editar(chave, 'id', { ...COMUNICADO, texto: 'A' }),
      (chave) => comunicacao.editar(chave, 'id', { ...COMUNICADO, texto: 'B' }),
    ],
    [
      `${C}/comunicados/{comunicado_id}/reacao/`,
      (chave) => comunicacao.reagir(chave, 'id', 'CIENTE', null),
      (chave) => comunicacao.reagir(chave, 'id', 'DUVIDA', null),
    ],
    [
      `${C}/documentos/{documento_id}/versoes/`,
      (chave) => comunicacao.novaVersao(chave, 'id', { motivo: 'A', arquivo: FOTO }),
      (chave) => comunicacao.novaVersao(chave, 'id', { motivo: 'B', arquivo: FOTO }),
    ],
    [
      '/api/v1/eventos/{evento_id}/editar/',
      (chave) => eventos.editar(chave, 'id', { ...EVENTO, justificativa: 'A' }),
      (chave) => eventos.editar(chave, 'id', { ...EVENTO, justificativa: 'B' }),
    ],
    [
      `${F}/chaves-pix/`,
      (chave) => financeiro.criarChavePix(chave, { ...PIX, chave: 'a@clube.example', padrao: true }),
      (chave) => financeiro.criarChavePix(chave, { ...PIX, chave: 'b@clube.example', padrao: false }),
    ],
  ]

  it('toda rota de editar, reagir, chave Pix e versão está entre as que mudam o que já existe', () => {
    // A versão de um item que existe, como a do documento. A do aplicativo é um registro novo.
    const mudam = /\/(editar|reacao|chaves-pix)\/$|\}\/versoes\/$/
    const noContrato = protegidasNoContrato().filter((rota) => mudam.test(rota))

    expect(MUDAM_O_QUE_EXISTE.map(([rota]) => rota).sort()).toEqual(noContrato.sort())
  })

  it.each(MUDAM_O_QUE_EXISTE)('%s: A cai, B cai, e voltar a A leva chave nova', async (_rota, a, b) => {
    const chaves = await chavesDe([], [a, b, a])

    expect(new Set(chaves).size).toBe(3)
  })

  it.each(MUDAM_O_QUE_EXISTE)('%s: a queda e o 401 repetem a chave de A', async (_rota, a) => {
    const chaves = await chavesDe(['queda', 'queda', 401], [a, a, a, a])

    expect(chaves).toEqual([chaves[0], chaves[0], chaves[0], chaves[0]])
  })

  it.each(MUDAM_O_QUE_EXISTE)('%s: B recusado não solta a chave de A', async (_rota, a, b) => {
    const chaves = await chavesDe(['queda', 400], [a, b, a])

    expect(chaves[2]).toBe(chaves[0])
  })

  it('numa criação, as chaves de A e de B ficam guardadas', async () => {
    const a: Enviar = (chave) => comunicacao.comentar(chave, 'id', 'A')
    const b: Enviar = (chave) => comunicacao.comentar(chave, 'id', 'B')

    const chaves = await chavesDe([], [a, b, a, b])

    expect(chaves[1]).not.toBe(chaves[0])
    expect(chaves.slice(2)).toEqual(chaves.slice(0, 2))
  })

  it('a reação que a tela mostra faz parte do envio: ' +
    'retirá-la não é repetir o toque que a marcou', async () => {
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
