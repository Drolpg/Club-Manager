// Toda rota que a API protege da repetição, e que o app usa, manda a chave e a repete depois de uma queda
// (ADR-030). A lista vem do contrato: uma rota protegida nova falha aqui até ganhar o caso dela.
import { act, renderHook } from '@testing-library/react-native'

import { useComandosDeConvite } from '@/administracao/convites'
import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useComandosDeChavePix } from '@/catalogos/comandos'
import {
  useComentar,
  useEditarComentario,
  useEditarComunicado,
  usePublicar,
  useReagir,
} from '@/comunicados/comandos'
import { useEnviarDocumento, useNovaVersao, useRegistrarAta } from '@/documentos/comandos'
import { useEditar, usePropor } from '@/eventos/comandos'
import {
  useCriarCobranca,
  useCriarLote,
  useCriarRecorrencia,
  useCriarSuspensao,
  useRegistrarEntrada,
} from '@/financeiro/comandos'
import { useComandoDaSaida } from '@/financeiro/comandosDeSaidas'
import { usePedirGasto } from '@/financeiro/comandosDoGasto'
import { useCotacaoDoGasto } from '@/financeiro/cotacaoDoGasto'
import { useComandosDaMarca } from '@/marca/gestao'
import { usePedir, useRepetir } from '@/relatorios/consultas'
import { apiFalsa, json } from '@/test/apiFalsa'
import { criarProvedores } from '@/test/provedores'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }))
jest.mock('@/arquivos/comprovantes', () => ({
  ...jest.requireActual('@/arquivos/comprovantes'),
  parteDoComprovante: () => 'parte do arquivo',
}))

type Caso = { rota: string; usar: () => (...dados: never[]) => Promise<unknown>; dados: unknown[] }

const ID = '0190d000-0000-7000-8000-0000000000a1'
const FOTO: ComprovanteEscolhido = { uri: 'file:///envios/a.jpg', nome: 'a.jpg', mime: 'image/jpeg' }
const ITENS = [{ descricao: 'Bolas', valor: '10.00' }]
const EVENTO = { titulo: 'Amistoso' }
const ENTRADA = { valor: '10.00', origem: 'Rifa' }
const SOBRA = { acao: 'devolver_sobra', valor: '10.00', data: null, evidenciaTexto: 'Pix' }

const F = '/api/v1/financeiro'
const C = '/api/v1/comunicacao'

const CASOS: Caso[] = [
  { rota: '/api/v1/acesso/convites/', usar: () => useComandosDeConvite().gerar, dados: [] },
  {
    rota: `${C}/comentarios/{comentario_id}/editar/`,
    usar: () => useEditarComentario(ID, ID).mutateAsync,
    dados: ['Texto'],
  },
  {
    rota: `${C}/comunicados/`,
    usar: () => usePublicar().mutateAsync,
    dados: [{ tipo: 'COMUNICADO', titulo: 'Título', texto: 'Texto', documentosIds: [] }],
  },
  {
    rota: `${C}/comunicados/{comunicado_id}/comentarios/`,
    usar: () => useComentar(ID).mutateAsync,
    dados: ['Texto'],
  },
  {
    rota: `${C}/comunicados/{comunicado_id}/editar/`,
    usar: () => useEditarComunicado(ID).mutateAsync,
    dados: [{ titulo: 'Título', texto: 'Texto', documentosIds: [] }],
  },
  {
    rota: `${C}/comunicados/{comunicado_id}/reacao/`,
    usar: () => useReagir(ID, null).mutateAsync,
    dados: ['CURTIR'],
  },
  {
    rota: `${C}/documentos/`,
    usar: () => useEnviarDocumento().mutateAsync,
    dados: [{ titulo: 'Estatuto', descricao: '', categoriaId: null, arquivo: FOTO }],
  },
  {
    rota: `${C}/documentos/{documento_id}/versoes/`,
    usar: () => useNovaVersao(ID).mutateAsync,
    dados: [{ motivo: 'Correção', arquivo: FOTO }],
  },
  {
    rota: `${C}/documentos/atas/`,
    usar: () => useRegistrarAta().mutateAsync,
    dados: [{ titulo: 'Ata', descricao: '', dataDaReuniao: undefined, arquivo: FOTO }],
  },
  {
    rota: '/api/v1/eventos/',
    usar: () => usePropor().mutateAsync,
    dados: [{ corpo: EVENTO, aprovadorIndicadoId: null }],
  },
  {
    rota: '/api/v1/eventos/{evento_id}/editar/',
    usar: () => useEditar(ID).mutateAsync,
    dados: [{ corpo: EVENTO, justificativa: 'Mudou' }],
  },
  {
    rota: `${F}/chaves-pix/`,
    usar: () => useComandosDeChavePix().cadastrar,
    dados: [{ tipo: 'EMAIL', chave: 'pix@example.org' }, false],
  },
  { rota: `${F}/cobrancas/`, usar: () => useCriarCobranca().mutateAsync, dados: [{ valor: '10.00' }] },
  { rota: `${F}/cobrancas/lote/`, usar: () => useCriarLote().mutateAsync, dados: [{ valor: '10.00' }] },
  { rota: `${F}/cotacoes/`, usar: () => useCotacaoDoGasto(escolhaCom(FOTO)), dados: [] },
  {
    rota: `${F}/entradas/`,
    usar: () => useRegistrarEntrada().mutateAsync,
    dados: [{ corpo: ENTRADA, comprovante: null }],
  },
  {
    rota: `${F}/entradas/`,
    usar: () => useRegistrarEntrada().mutateAsync,
    dados: [{ corpo: ENTRADA, comprovante: FOTO }],
  },
  {
    rota: `${F}/gastos/`,
    usar: () => usePedirGasto().mutateAsync,
    dados: [
      {
        descricao: 'Bolas',
        categoriaId: ID,
        setorId: ID,
        itens: ITENS,
        cotacaoId: null,
        aprovadorIndicadoId: null,
      },
    ],
  },
  { rota: `${F}/recorrencias/`, usar: () => useCriarRecorrencia().mutateAsync, dados: [{ valor: '10.00' }] },
  {
    rota: `${F}/saidas/{saida_id}/complementos/`,
    usar: () => useComandoDaSaida(ID).mutateAsync,
    dados: [
      { acao: 'pedir_complemento', itens: ITENS, descricao: '', cotacaoId: null, aprovadorIndicadoId: null },
    ],
  },
  {
    rota: `${F}/saidas/{saida_id}/devolucoes/`,
    usar: () => useComandoDaSaida(ID).mutateAsync,
    dados: [{ ...SOBRA, comprovante: null }],
  },
  {
    rota: `${F}/saidas/{saida_id}/devolucoes/`,
    usar: () => useComandoDaSaida(ID).mutateAsync,
    dados: [{ ...SOBRA, comprovante: FOTO }],
  },
  { rota: `${F}/suspensoes/`, usar: () => useCriarSuspensao().mutateAsync, dados: [{ diretor_id: ID }] },
  { rota: '/api/v1/marca/ativos/', usar: () => useComandosDaMarca().enviarAtivo, dados: ['ESCUDO', FOTO] },
  {
    rota: '/api/v1/marca/estilos/',
    usar: () => useComandosDaMarca().criarEstilo,
    dados: [{ nome: 'Copa', base: 'claro', cor: '#0369A1' }],
  },
  {
    rota: '/api/v1/relatorios/pedidos/',
    usar: () => usePedir().mutateAsync,
    dados: [{ tipo: 'financeiro', formato: 'PDF', parametros: {} }],
  },
  {
    rota: '/api/v1/relatorios/pedidos/{pedido_id}/repetir/',
    usar: () => useRepetir(ID).mutateAsync,
    dados: [],
  },
]

// O app abre o gasto e o evento pelas rotas próprias; a segunda é a genérica do motor. Quem publica o
// aplicativo é o site.
const O_APP_NAO_USA = ['/api/v1/aplicativo/versoes/', '/api/v1/aprovacoes/solicitacoes/']

const { readdirSync, readFileSync, statSync } = jest.requireActual('node:fs') as {
  readdirSync: (pasta: string) => string[]
  readFileSync: (arquivo: string, codificacao: 'utf8') => string
  statSync: (caminho: string) => { isDirectory: () => boolean }
}

function escolhaCom(comprovante: ComprovanteEscolhido) {
  return { comprovante } as Parameters<typeof useCotacaoDoGasto>[0]
}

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

function codigoDoApp(pasta = 'src'): string {
  return readdirSync(pasta)
    .map((nome) => `${pasta}/${nome}`)
    .filter((caminho) => !/\.test\.|\/test$|esquema\.ts$/.test(caminho))
    .map((caminho) =>
      statSync(caminho).isDirectory() ? codigoDoApp(caminho) : readFileSync(caminho, 'utf8'),
    )
    .join('\n')
}

it('cada rota protegida do contrato tem um caso, ou o app não a usa', () => {
  const comCaso = [...new Set(CASOS.map((caso) => caso.rota))]

  expect([...comCaso, ...O_APP_NAO_USA].sort()).toEqual(protegidasNoContrato().sort())
})

it.each(O_APP_NAO_USA)('o app não escreve em %s', (rota) => {
  expect(codigoDoApp()).not.toMatch(new RegExp(`POST\\(\\s*['"\`]${rota}['"\`]`))
})

it.each(CASOS.map((caso, posicao) => [`${caso.rota} (${posicao})`, caso] as const))(
  '%s: a queda repete a chave, e o sucesso a troca',
  async (_nome, { rota, usar, dados }) => {
    const chaves: (string | null)[] = []
    const caminho = rota.replace(/\{[^}]+\}/g, ID)
    const api = apiFalsa()
    api.fetch.mockImplementation(async (pedido: Request) => {
      // A marca e as consultas de volta não importam aqui: ficam sem rede.
      if (pedido.method !== 'POST') throw new TypeError('Network request failed')
      expect(new URL(pedido.url).pathname).toBe(caminho)
      chaves.push(pedido.headers.get('Idempotency-Key'))
      if (chaves.length === 1) throw new TypeError('Network request failed')
      return json(201, { id: ID })
    })
    const { Provedores } = criarProvedores(api)
    const { result } = await renderHook(usar, { wrapper: Provedores })
    const comando = result.current as (...dados: unknown[]) => Promise<unknown>
    const enviar = async () => {
      let falha: unknown = null
      await act(async () => {
        await comando(...dados).catch((erro: unknown) => (falha = erro))
      })
      return falha
    }

    expect(await enviar()).toMatchObject({ codigo: 'ENVIO_SEM_RESPOSTA' })
    expect(await enviar()).toBeNull()
    // A cotação aceita não é enviada de novo com o mesmo arquivo: não há terceiro envio a conferir.
    if (rota !== `${F}/cotacoes/`) {
      expect(await enviar()).toBeNull()
      expect(chaves[2]).not.toBe(chaves[1])
    }

    expect(chaves[0]).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
    expect(chaves[1]).toBe(chaves[0])
  },
)
