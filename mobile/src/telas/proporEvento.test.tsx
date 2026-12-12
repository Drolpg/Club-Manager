import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  ACOES_DE_EVENTOS,
  APROVADORA,
  apiDeEventos,
  detalheDoEvento,
  ID_DA_FESTA,
  PROPOR,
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

const PROPOE = ['ver_eventos', 'propor_evento']

async function abrirProposta(falsa: ReturnType<typeof apiDeEventos>) {
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
  await fireEvent.press(await screen.findByRole('button', { name: 'Propor evento' }))
  await screen.findByTestId('propor-evento')
}

async function preencher() {
  await fireEvent.changeText(screen.getByTestId('evento-campo-titulo'), 'Festa de fim de ano')
  await fireEvent.changeText(screen.getByTestId('evento-campo-descricao'), 'Na sede')
  await fireEvent.changeText(screen.getByTestId('evento-campo-data'), '20/12/2026')
  await fireEvent.changeText(screen.getByTestId('evento-campo-hora'), '19:30')
  await fireEvent.changeText(screen.getByTestId('evento-campo-local'), 'Sede')
  await fireEvent.press(screen.getByTestId(`evento-categoria-${ID_DA_FESTA}`))
  await fireEvent(screen.getByTestId('evento-campo-custo'), 'valueChange', true)
}

const corpos = (falsa: ReturnType<typeof apiDeEventos>) =>
  falsa.pedidos.filter((p) => p.rota === PROPOR).map((p) => p.corpo)

describe('propor evento (RF-085, RF-035)', () => {
  it('envia o corpo exato, sem o aprovador quando a API não o exige, e abre o evento criado', async () => {
    const falsa = apiDeEventos(PROPOE, {
      [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
      [PROPOR]: () => json(201, detalheDoEvento({ titulo: 'Festa de fim de ano', situacao: 'EM_APROVACAO' })),
      ...rotasDoDetalheDoEvento(detalheDoEvento({ titulo: 'Festa de fim de ano', situacao: 'EM_APROVACAO' })),
    })
    await abrirProposta(falsa)

    expect(screen.queryByText('Aprovador indicado')).toBeNull()
    await preencher()
    await fireEvent.press(screen.getByTestId('propor-evento-enviar'))

    expect(await screen.findByRole('header', { name: 'Festa de fim de ano' })).toBeOnTheScreen()
    expect(corpos(falsa)).toEqual([
      {
        titulo: 'Festa de fim de ano',
        descricao: 'Na sede',
        inicio: '2026-12-20T19:30',
        local: 'Sede',
        envolve_custo: true,
        categoria_id: ID_DA_FESTA,
      },
    ])

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('tab', { name: 'Calendário' })).toBeOnTheScreen()
  })

  it('com a exigência da API, mostra só os elegíveis e envia o aprovador escolhido', async () => {
    const falsa = apiDeEventos(PROPOE, {
      [REFERENCIAS_DO_EVENTO]: referenciasDoEvento({
        precisa_indicar_aprovador: true,
        aprovadores_elegiveis: [APROVADORA],
      }),
      [PROPOR]: () => json(201, detalheDoEvento()),
      ...rotasDoDetalheDoEvento(),
    })
    await abrirProposta(falsa)

    expect(screen.getByText('Aprovador indicado')).toBeOnTheScreen()
    expect(screen.queryByText('Paula Proponente')).toBeNull()
    await preencher()
    await fireEvent.press(screen.getByTestId(`evento-aprovador-${APROVADORA.id}`))
    await fireEvent.press(screen.getByTestId('propor-evento-enviar'))

    await waitFor(() => expect(corpos(falsa)).toHaveLength(1))
    expect(corpos(falsa)[0]).toMatchObject({ aprovador_indicado_id: APROVADORA.id })
  })

  it('sem categoria escolhida, o campo fica fora do corpo e o erro da API aparece no campo', async () => {
    const falsa = apiDeEventos(PROPOE, {
      [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
      [PROPOR]: erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
        categoria_id: ['Este campo é obrigatório.'],
        inicio: ['A data e a hora do evento precisam estar no futuro.'],
      }),
    })
    await abrirProposta(falsa)

    await fireEvent.changeText(screen.getByTestId('evento-campo-titulo'), 'Festa')
    await fireEvent.press(screen.getByTestId('propor-evento-enviar'))

    expect(await screen.findByText('Este campo é obrigatório.')).toBeOnTheScreen()
    expect(screen.getByText('A data e a hora do evento precisam estar no futuro.')).toBeOnTheScreen()
    expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
    expect(corpos(falsa)[0]).not.toHaveProperty('categoria_id')
    expect(corpos(falsa)[0]).not.toHaveProperty('aprovador_indicado_id')
  })

  it('o 422 aparece no rodapé, e o 403 reconsulta as ações gerais', async () => {
    let resposta = erroDaApi(422, 'APROVADOR_NAO_INDICADO', 'Indique outro aprovador para este pedido.')
    const falsa = apiDeEventos(PROPOE, {
      [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
      [PROPOR]: () => resposta(),
    })
    await abrirProposta(falsa)
    await preencher()

    await fireEvent.press(screen.getByTestId('propor-evento-enviar'))
    expect(await screen.findByText('Indique outro aprovador para este pedido.')).toBeOnTheScreen()

    const consultas = () => falsa.pedidos.filter((p) => p.rota === ACOES_DE_EVENTOS).length
    const antes = consultas()
    resposta = erroDaApi(403, 'PERMISSION_DENIED')
    await fireEvent.press(screen.getByTestId('propor-evento-enviar'))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(consultas()).toBeGreaterThan(antes))
  })
})
