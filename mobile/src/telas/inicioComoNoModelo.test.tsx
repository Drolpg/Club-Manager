import { fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  ACOES_DE_APROVACOES,
  apiDoPainel,
  comAcoes,
  doDia,
  doMes,
  painelBasico,
  painelCompleto,
  painelPorMes,
} from '@/test/painelFalso'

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

const ESCONDIDOS = { includeHiddenElements: true }

type No = { props: Record<string, unknown>; children: (No | string)[] | null }

function estilo(elemento: { props: { style?: unknown } }) {
  return StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
}

// A posição de cada bloco na tela desenhada, na ordem em que aparece.
function ordem(...ids: string[]): string[] {
  const vistos: string[] = []
  const visitar = (no: No | string | null) => {
    if (no === null || typeof no === 'string') return
    if (typeof no.props.testID === 'string') vistos.push(no.props.testID)
    no.children?.forEach(visitar)
  }
  const raiz = screen.toJSON() as unknown as No | No[] | null
  for (const no of Array.isArray(raiz) ? raiz : [raiz]) visitar(no)
  const posicao = (id: string) => vistos.indexOf(id)
  for (const id of ids) expect([id, posicao(id)]).not.toEqual([id, -1])
  return [...ids].sort((a, b) => posicao(a) - posicao(b))
}

describe('"Início" como no modelo aprovado (RF-168, RNF-21)', () => {
  it('destaque, atalhos, entradas e saídas, pendências e o resto, nessa ordem', async () => {
    await abrirApp(apiDoPainel())
    await screen.findByTestId('destaque')

    const blocos = [
      'inicio-cabecalho',
      'destaque',
      'atalhos',
      'entradas-do-mes',
      'saidas-do-mes',
      'troca-de-mes',
      'pendencias',
      'numeros-do-mes',
    ]
    expect(ordem(...blocos)).toEqual(blocos)
  })

  it('o destaque tem a barra e uma linha com Comprometido e Acumulado, sem título nem legenda', async () => {
    await abrirApp(apiDoPainel())
    const destaque = within(await screen.findByTestId('destaque'))

    expect(destaque.getByText('Saldo livre hoje')).toBeOnTheScreen()
    expect(destaque.getByText('Comprometido R$ 70,00')).toBeOnTheScreen()
    expect(destaque.getByText('Acumulado R$ 430,50')).toBeOnTheScreen()
    expect(destaque.queryByText('Composição do saldo')).toBeNull()
    expect(destaque.queryByText('Comprometido')).toBeNull()
    expect(estilo(screen.getByTestId('grafico-do-saldo', ESCONDIDOS))).toMatchObject({ height: 10, gap: 3 })
    expect(estilo(screen.getByTestId('grafico-do-saldo-parte-0', ESCONDIDOS))).toMatchObject({
      flexGrow: 837,
      borderRadius: 9,
    })
  })

  it('em outro mês, o destaque segue com o acumulado de hoje, e o do mês fica nos números dele', async () => {
    const novembro = painelCompleto({ mes: '2026-11', do_mes: doMes({ saldo_acumulado: '99.00' }) })
    const meses = painelPorMes(painelCompleto(), { '2026-11': novembro })
    await abrirApp(apiDoPainel(meses.responder))
    await screen.findByText('Acumulado R$ 430,50')

    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }))

    expect(await screen.findByText('Entradas em nov.')).toBeOnTheScreen()
    const destaque = within(screen.getByTestId('destaque'))
    expect(destaque.getByText('Acumulado R$ 430,50')).toBeOnTheScreen()
    expect(within(screen.getByTestId('numeros-do-mes')).getByText('R$ 99,00')).toBeOnTheScreen()
  })

  it('o acumulado do destaque é o de hoje, e não o do mês', async () => {
    await abrirApp(apiDoPainel(painelCompleto({ do_mes: doMes({ saldo_acumulado: '99.00' }) })))
    const destaque = within(await screen.findByTestId('destaque'))

    expect(destaque.getByText('Acumulado R$ 430,50')).toBeOnTheScreen()
    expect(destaque.queryByText('Acumulado R$ 99,00')).toBeNull()
  })

  it('numa API sem o acumulado de hoje, vale o do mês corrente, e em outro mês ele some', async () => {
    // Como a API de antes respondia: sem o campo.
    const deAntes = { ...doDia(), saldo_acumulado: undefined as unknown as string }
    const novembro = painelCompleto({
      mes: '2026-11',
      hoje: deAntes,
      do_mes: doMes({ saldo_acumulado: '99.00' }),
    })
    const meses = painelPorMes(painelCompleto({ hoje: deAntes }), { '2026-11': novembro })
    await abrirApp(apiDoPainel(meses.responder))
    await screen.findByText('Acumulado R$ 430,50')

    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }))

    expect(await screen.findByText('Entradas em nov.')).toBeOnTheScreen()
    expect(screen.getByText('R$ 99,00')).toBeOnTheScreen()
    expect(screen.queryByText(/^Acumulado/)).toBeNull()
    expect(screen.getByText('Comprometido R$ 70,00')).toBeOnTheScreen()
  })

  it('entradas e saídas têm o valor em 20, numa linha, e o mês por extenso na leitura', async () => {
    await abrirApp(apiDoPainel())

    const entradas = await screen.findByLabelText('Entradas em dezembro de 2026: R$ 450,50')
    expect(within(entradas).getByText('Entradas em dez.')).toBeOnTheScreen()
    const valor = within(entradas).getByText('R$ 450,50')
    expect(estilo(valor)).toMatchObject({ fontFamily: 'Outfit_600SemiBold', fontSize: 20 })
    expect(valor.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
    expect(screen.getByLabelText('Saídas em dezembro de 2026: R$ 120,00')).toBeOnTheScreen()
  })

  it('pendências e próximo evento ficam num cartão só, com o número à direita', async () => {
    await abrirApp(apiDoPainel(painelCompleto(), { [ACOES_DE_APROVACOES]: comAcoes('ver_solicitacoes') }))

    const cartao = within(await screen.findByTestId('pendencias'))
    await waitFor(() => expect(cartao.getByText('toque para decidir')).toBeOnTheScreen())
    expect(cartao.getByText('Na sua fila')).toBeOnTheScreen()
    expect(cartao.getByText('4')).toBeOnTheScreen()
    expect(cartao.getByText('Gasto 5 · Evento 1 em análise')).toBeOnTheScreen()
    expect(cartao.getByText('6 cobranças de 2 devedores')).toBeOnTheScreen()
    expect(cartao.getByText('R$ 55,00')).toBeOnTheScreen()
    expect(cartao.getByRole('header', { name: 'Próximos eventos' })).toBeOnTheScreen()
    expect(cartao.getByText('Festa de <b>fim</b> de ano')).toBeOnTheScreen()
  })

  it('o sino do cabeçalho tem alvo de 44 e abre as notificações', async () => {
    await abrirApp(
      apiDoPainel(painelCompleto(), {
        'GET /api/v1/notificacoes/': () => json(200, { itens: [], tem_mais: false }),
      }),
    )
    const cabecalho = within(await screen.findByTestId('inicio-cabecalho'))
    const sino = cabecalho.getByRole('button', { name: 'Abrir notificações' })
    expect(estilo(sino)).toMatchObject({ minHeight: 44, minWidth: 44 })
    expect(estilo(cabecalho.getByTestId('inicio-escudo'))).toMatchObject({ width: 42, height: 42 })
    expect(estilo(cabecalho.getByText('Olá, Ana Diretora.')).fontSize).toBe(19)

    await fireEvent.press(sino)

    expect(screen).toHavePathname('/notificacoes')
  })

  it('a troca de mês é um controle discreto, com alvos de 44', async () => {
    await abrirApp(apiDoPainel())
    const troca = within(await screen.findByTestId('troca-de-mes'))

    expect(troca.getByRole('header', { name: 'Dezembro de 2026' })).toBeOnTheScreen()
    for (const nome of ['Mês anterior', 'Próximo mês']) {
      expect(estilo(troca.getByRole('button', { name: nome }))).toMatchObject({ minHeight: 44, minWidth: 44 })
      expect(troca.queryByText(nome)).toBeNull()
    }
  })

  it('o básico não mostra número do clube, e o aviso fica num cartão com a borda de aviso', async () => {
    await abrirApp(apiDoPainel(painelBasico()))

    const aviso = await screen.findByTestId('aviso-de-classificacao')
    expect(estilo(aviso)).toMatchObject({ borderWidth: 1, borderRadius: 22 })
    expect(within(aviso).getByText(/aguarda a classificação/)).toBeOnTheScreen()
    for (const texto of [/^Saldo livre/, /^Entradas em/, /^Saídas em/, /^Comprometido/, /^Acumulado/]) {
      expect(screen.queryByText(texto)).toBeNull()
    }
    expect(screen.queryByTestId('pendencias')).toBeNull()
  })
})
