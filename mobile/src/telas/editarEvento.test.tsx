import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDeEventos,
  detalheDoEvento,
  EDITAR,
  ID_DA_FESTA,
  ID_DO_EVENTO,
  REFERENCIAS_DO_EVENTO,
  referenciasDoEvento,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 12, 10, 0) }))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const ID_DA_CATEGORIA_ANTIGA = '0b9e4f2a-0000-4000-8000-0000000000a9'
const corpos = (falsa: ReturnType<typeof apiDeEventos>) =>
  falsa.pedidos.filter((p) => p.rota === EDITAR).map((p) => p.corpo)

async function abrirEdicao(falsa: ReturnType<typeof apiDeEventos>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
  await fireEvent.press(await screen.findByRole('button', { name: 'Editar evento' }))
  await screen.findByTestId('editar-evento')
}

describe('editar evento (RF-089)', () => {
  it('abre com os dados da API, sem aprovador, e volta ao detalhe com o texto do catálogo', async () => {
    const atual = detalheDoEvento({ acoes: ['editar'] })
    const falsa = apiDeEventos(['ver_eventos'], {
      ...rotasDoDetalheDoEvento(atual),
      [REFERENCIAS_DO_EVENTO]: referenciasDoEvento({
        precisa_indicar_aprovador: true,
        aprovadores_elegiveis: [{ id: 'x', nome: 'Outra Pessoa' }],
      }),
      [EDITAR]: () => json(200, atual),
    })
    await abrirEdicao(falsa)

    expect(screen.getByTestId('evento-campo-titulo').props.value).toBe('Amistoso contra o Vila')
    expect(screen.getByTestId('evento-campo-data').props.value).toBe('20/12/2026')
    expect(screen.getByTestId('evento-campo-hora').props.value).toBe('19:30')
    expect(screen.getByRole('radio', { name: 'Jogo' }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.queryByText('Aprovador indicado')).toBeNull()

    await fireEvent.changeText(screen.getByTestId('evento-campo-hora'), '20:00')
    await fireEvent.changeText(screen.getByTestId('evento-campo-justificativa'), 'Mudou o horário')
    await fireEvent.press(screen.getByTestId('editar-evento-salvar'))

    expect(await screen.findByText('Pronto: o evento foi atualizado.')).toBeOnTheScreen()
    expect(corpos(falsa)).toEqual([
      {
        titulo: 'Amistoso contra o Vila',
        descricao: 'Jogo de fim de ano',
        inicio: '2026-12-20T20:00',
        local: 'Campo do bairro',
        envolve_custo: false,
        categoria_id: atual.categoria_id,
        justificativa: 'Mudou o horário',
      },
    ])
    expect(screen.queryByTestId('editar-evento')).toBeNull()
  })

  it('a categoria atual desativada continua como opção escolhida', async () => {
    const atual = detalheDoEvento({
      acoes: ['editar'],
      categoria_id: ID_DA_CATEGORIA_ANTIGA,
      categoria_nome: 'Amistoso antigo',
    })
    await abrirEdicao(
      apiDeEventos(['ver_eventos'], {
        ...rotasDoDetalheDoEvento(atual),
        [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
      }),
    )

    const antiga = screen.getByRole('radio', { name: 'Amistoso antigo' })
    expect(antiga.props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByRole('radio', { name: 'Festa' })).toBeOnTheScreen()
    expect(screen.getByTestId(`evento-categoria-${ID_DA_FESTA}`)).toBeOnTheScreen()
  })

  it('o erro da justificativa aparece no campo', async () => {
    const atual = detalheDoEvento({ acoes: ['editar'], situacao: 'RECUSADO' })
    const falsa = apiDeEventos(['ver_eventos'], {
      ...rotasDoDetalheDoEvento(atual),
      [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
      [EDITAR]: erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
        justificativa: ['Este campo é obrigatório.'],
      }),
    })
    await abrirEdicao(falsa)

    await fireEvent.press(screen.getByTestId('editar-evento-salvar'))

    expect(await screen.findByText('Este campo é obrigatório.')).toBeOnTheScreen()
    await waitFor(() => expect(corpos(falsa)).toHaveLength(1))
    expect(screen.getByTestId('editar-evento')).toBeOnTheScreen()
  })
})
