import { fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { apiDeEventos, CALENDARIO, eventoDoCalendario } from '@/test/eventosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
// O relógio do aparelho fica em 12/12/2026: o teste não depende da data de hoje.
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 12, 10, 0) }))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const DEZEMBRO = [
  eventoDoCalendario({ id: 'e1', titulo: 'Reunião de diretoria', inicio: '2026-12-05T20:00:00-03:00' }),
  eventoDoCalendario({ id: 'e2', titulo: 'Amistoso', inicio: '2026-12-12T19:30:00-03:00' }),
  eventoDoCalendario({
    id: 'e3',
    titulo: 'Churrasco',
    inicio: '2026-12-12T21:00:00-03:00',
    local: 'Sede',
    categoria_nome: 'Festa',
    situacao: 'REALIZADO',
  }),
]

function mesesPedidos(falsa: ReturnType<typeof apiDeEventos>): string[] {
  return falsa.pedidos.filter((p) => p.rota === CALENDARIO).map((p) => String(p.parametros.get('mes')))
}

async function abrirCalendario(falsa: ReturnType<typeof apiDeEventos>) {
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
  await screen.findByRole('header', { name: 'Eventos' })
}

describe('calendário do mês como agenda (RF-088, RN-021)', () => {
  it('abre no mês do aparelho, agrupa por dia na ordem da API e marca Hoje e Realizado', async () => {
    const falsa = apiDeEventos(['ver_eventos'], {
      [CALENDARIO]: (pedido) =>
        json(200, new URL(pedido.url).searchParams.get('mes') === '2026-12' ? DEZEMBRO : []),
    })
    await abrirCalendario(falsa)

    expect(await screen.findByText('Amistoso')).toBeOnTheScreen()
    expect(mesesPedidos(falsa)).toEqual(['2026-12'])
    expect(screen.getByRole('header', { name: 'dezembro de 2026' })).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Sáb, 05/12/2026' })).toBeOnTheScreen()
    const doDia12 = screen.getByTestId('agenda-dia-2026-12-12')
    expect(within(doDia12).getByText('Sáb, 12/12/2026')).toBeOnTheScreen()
    expect(within(doDia12).getByText('Hoje')).toBeOnTheScreen()
    expect(within(screen.getByTestId('agenda-dia-2026-12-05')).queryByText('Hoje')).toBeNull()
    expect(screen.getByText('19:30 · Campo do bairro')).toBeOnTheScreen()
    expect(screen.getByText('21:00 · Sede')).toBeOnTheScreen()
    expect(within(screen.getByTestId('evento-e3')).getByText('Realizado')).toBeOnTheScreen()
    expect(within(screen.getByTestId('evento-e2')).queryByText('Realizado')).toBeNull()
    const titulos = screen
      .getAllByText(/^(Reunião de diretoria|Amistoso|Churrasco)$/)
      .map((t) => t.props.children)
    expect(titulos).toEqual(['Reunião de diretoria', 'Amistoso', 'Churrasco'])
  })

  it('troca de mês para os dois lados, inclusive na virada do ano', async () => {
    const falsa = apiDeEventos(['ver_eventos'])
    await abrirCalendario(falsa)
    expect(await screen.findByText('Nenhum evento neste mês.')).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(await screen.findByRole('header', { name: 'janeiro de 2027' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(await screen.findByRole('header', { name: 'novembro de 2026' })).toBeOnTheScreen()

    await waitFor(() => expect(mesesPedidos(falsa)).toEqual(['2026-12', '2027-01', '2026-11']))
  })

  it('mostra o dia e a hora do texto da API, mesmo com outro deslocamento de fuso', async () => {
    const falsa = apiDeEventos(['ver_eventos'], {
      [CALENDARIO]: () =>
        json(200, [eventoDoCalendario({ id: 'e9', titulo: 'Viagem', inicio: '2026-12-31T23:45:00+09:00' })]),
    })
    await abrirCalendario(falsa)

    expect(await screen.findByText('23:45 · Campo do bairro')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Qui, 31/12/2026' })).toBeOnTheScreen()
  })
})
