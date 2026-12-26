import { act, fireEvent, screen } from '@testing-library/react-native'
import { router, type Href } from 'expo-router'
import { StyleSheet } from 'react-native'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDeEventos,
  detalheDoEvento,
  ID_DO_EVENTO,
  REFERENCIAS_DO_EVENTO,
  referenciasDoEvento,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

// O ambiente de teste vem com a letra a 200%; as medidas do modelo são as de 100%.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: 1 }),
}))
jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const acoes = (...lista: string[]) => () => json(200, { acoes: lista })
const pagina = () => json(200, { itens: [], tem_mais: false })

async function abrir(extras: Record<string, Responder> = {}) {
  await abrirApp(
    apiDeEventos(['ver_eventos', 'propor_evento'], {
      'GET /api/v1/aprovacoes/acoes/': acoes('ver_solicitacoes'),
      'GET /api/v1/aprovacoes/fila/': () => json(200, []),
      'GET /api/v1/comunicacao/acoes/': acoes(
        'ver_feed',
        'publicar_comunicado',
        'ver_documentos',
        'enviar_documento',
      ),
      'GET /api/v1/notificacoes/': pagina,
      'GET /api/v1/notificacoes/preferencias/': () =>
        json(200, { aviso_na_tela: true, email_informativos: false, push: true }),
      [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
      ...extras,
    }),
  )
  await screen.findByText(/^Olá/)
}

const ir = (rota: Href) => act(async () => router.push(rota))
const estilo = (elemento: { props: Record<string, unknown> }) =>
  StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>

type No = { type: string; props: Record<string, unknown>; children: (No | string)[] | null }

// A margem de baixo de cada área segura desenhada: "off" quando a tela não a desconta.
function margensDeBaixo(): unknown[] {
  const achadas: unknown[] = []
  const visitar = (no: No | string | null) => {
    if (no === null || typeof no === 'string') return
    if (no.type === 'RNCSafeAreaView') achadas.push((no.props.edges as { bottom?: unknown } | undefined)?.bottom)
    no.children?.forEach(visitar)
  }
  const raiz = screen.toJSON() as unknown as No | No[] | null
  for (const no of Array.isArray(raiz) ? raiz : [raiz]) visitar(no)
  return achadas
}

describe('medidas do modelo nas telas', () => {
  it('nas abas, o conteúdo vai até a barra, que já desconta a margem do sistema', async () => {
    await abrir()
    for (const aba of ['Aprovações', 'Financeiro', 'Avisos', 'Mais']) {
      await fireEvent.press(await screen.findByRole('tab', { name: aba }))
    }

    const margens = margensDeBaixo()
    expect(margens.length).toBeGreaterThan(0)
    expect(new Set(margens)).toEqual(new Set(['off']))
  })

  it('nas telas abertas de uma aba, também: a barra continua embaixo', async () => {
    await abrir()
    await ir('/evento/novo')
    await screen.findByTestId('propor-evento')

    expect(new Set(margensDeBaixo())).toEqual(new Set(['off']))
  })

  it('sem sessão, não há barra, e a tela desconta a margem de baixo', async () => {
    guardado.delete('cm.token')
    await abrirApp(apiDeEventos([]))
    await screen.findByLabelText('Senha')

    expect(new Set(margensDeBaixo())).toEqual(new Set(['additive']))
  })

  it.each([
    ['/feed', 'feed-publicar', 'feed-topo'],
    ['/documentos', 'documentos-enviar', 'documentos-topo'],
  ] as const)('em %s, os botões ficam a 14 da lista', async (rota, botao, topo) => {
    await abrir()
    await ir(rota)
    await screen.findByTestId(botao)

    // A lista começa 10 abaixo do topo.
    expect(estilo(screen.getByTestId(topo)).paddingBottom).toBe(4)
  })

  it('as opções à vista num formulário ficam juntas, sem o espaço que o cartão põe entre as partes', async () => {
    await abrir()
    await ir('/evento/novo')

    expect(estilo(await screen.findByTestId('evento-categoria-opcoes')).gap).toBe(4)
  })

  it('o primeiro registro do histórico fica só com o espaço que o cartão põe depois do título', async () => {
    await abrir(rotasDoDetalheDoEvento(detalheDoEvento()))
    await ir({ pathname: '/evento/[id]', params: { id: ID_DO_EVENTO } })

    const registros = await screen.findAllByTestId('registro-do-historico')
    expect(registros.map((registro) => estilo(registro).paddingTop)).toEqual([0, undefined])
  })
})
