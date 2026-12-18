import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDoFeed,
  comunicadoDaLista,
  DESAFIXAR,
  DESPUBLICAR,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  FIXAR,
  ID_DO_COMUNICADO,
  LISTA_DO_FEED,
  REPUBLICAR,
} from '@/test/comunicadosFalsos'
import { ACOES_DE_COMUNICACAO } from '@/test/documentosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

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

const GERENCIA = ['editar_comunicado', 'despublicar', 'fixar', 'reagir', 'comentar']

async function abrirDetalhe(extras: Record<string, Responder> = {}, acoes = GERENCIA) {
  const falsa = apiDoFeed(['ver_feed'], {
    [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado({ acoes })),
    ...extras,
  })
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/comunicado/${ID_DO_COMUNICADO}`))
  await screen.findByTestId('detalhe-do-comunicado')
  return falsa
}

function codigosDosBotoes(): string[] {
  return screen
    .queryAllByRole('button')
    .map((botao) => String(botao.props.testID ?? ''))
    .filter((id) => id.startsWith('comunicado-acao-'))
    .map((id) => id.replace('comunicado-acao-', ''))
}

describe('ações do comunicado (RF-167, RNF-16)', () => {
  it('Editar comunicado abre a tela de edição', async () => {
    await abrirDetalhe()

    await fireEvent.press(screen.getByRole('button', { name: 'Editar comunicado' }))

    expect(await screen.findByTestId('editar-comunicado')).toBeOnTheScreen()
  })

  it('Fixar, Desafixar e Republicar enviam na hora e trocam o detalhe', async () => {
    const falsa = await abrirDetalhe({
      [FIXAR]: () =>
        json(200, detalheDoComunicado({ fixado: true, acoes: ['editar_comunicado', 'desafixar', 'reagir'] })),
      [DESAFIXAR]: () =>
        json(200, detalheDoComunicado({ fixado: false, acoes: ['despublicar', 'republicar', 'fixar'] })),
      [REPUBLICAR]: () => json(200, detalheDoComunicado({ acoes: ['despublicar', 'fixar', 'reagir'] })),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Fixar' }))
    expect(await screen.findByText('Pronto: o comunicado foi atualizado.')).toBeOnTheScreen()
    expect(screen.getByText(/ · fixado$/)).toBeOnTheScreen()
    expect(codigosDosBotoes()).toEqual(['editar_comunicado', 'desafixar'])

    await fireEvent.press(screen.getByRole('button', { name: 'Desafixar' }))
    await waitFor(() => expect(screen.queryByText(/ · fixado$/)).toBeNull())
    expect(codigosDosBotoes()).toEqual(['despublicar', 'republicar', 'fixar'])

    await fireEvent.press(screen.getByRole('button', { name: 'Republicar' }))
    await waitFor(() => expect(codigosDosBotoes()).toEqual(['despublicar', 'fixar']))
    expect(falsa.pedidos.filter((p) => [FIXAR, DESAFIXAR, REPUBLICAR].includes(p.rota))).toHaveLength(3)
  })

  it('o fixado vai para Fixados no feed', async () => {
    let fixado = false
    await abrirApp(
      apiDoFeed(['ver_feed'], {
        [LISTA_DO_FEED]: () =>
          json(200, {
            fixados: fixado ? [comunicadoDaLista({ fixado: true })] : [],
            itens: fixado ? [] : [comunicadoDaLista()],
            tem_mais: false,
          }),
        [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado({ acoes: ['fixar'] })),
        [FIXAR]: () => {
          fixado = true
          return json(200, detalheDoComunicado({ fixado: true, acoes: ['desafixar'] }))
        },
      }),
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    expect(await screen.findByText('Assembleia de dezembro')).toBeOnTheScreen()
    expect(screen.queryByText('Fixados')).toBeNull()

    await fireEvent.press(screen.getByTestId(`comunicado-${ID_DO_COMUNICADO}`))
    await fireEvent.press(await screen.findByRole('button', { name: 'Fixar' }))
    await screen.findByRole('button', { name: 'Desafixar' })
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))

    expect(await screen.findByText('Fixados')).toBeOnTheScreen()
  })

  it.each([
    ['Fixar', FIXAR, 'JA_ESTA_FIXADO', 'O comunicado já está fixado.'],
    ['Desafixar', DESAFIXAR, 'NAO_ESTA_FIXADO', 'O comunicado não está fixado.'],
    ['Republicar', REPUBLICAR, 'COMUNICADO_JA_PUBLICADO', 'O comunicado já está publicado.'],
  ])('422 em %s mostra o texto do código e consulta o comunicado', async (rotulo, rota, codigo, texto) => {
    const falsa = await abrirDetalhe(
      { [rota]: erroDaApi(422, codigo) },
      ['fixar', 'desafixar', 'republicar'],
    )
    const antes = falsa.pedidos.filter((p) => p.rota === DETALHE_DO_COMUNICADO).length

    await fireEvent.press(screen.getByRole('button', { name: rotulo }))

    expect(await screen.findByText(texto)).toBeOnTheScreen()
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === DETALHE_DO_COMUNICADO).length).toBeGreaterThan(antes),
    )
  })

  it('Despublicar pede o motivo dentro do detalhe, mostra o erro no campo e despublica', async () => {
    let enviados = 0
    const falsa = await abrirDetalhe({
      [DESPUBLICAR]: async (pedido) => {
        enviados += 1
        const { motivo } = (await pedido.json()) as { motivo: string }
        if (!motivo) {
          return erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
            motivo: ['Informe o motivo.'],
          })()
        }
        return json(
          200,
          detalheDoComunicado({
            situacao: 'DESPUBLICADO',
            despublicado: {
              em: '2026-12-11T09:00:00-03:00',
              por: { id: 'u-9', nome: 'Gabriela Gerente' },
              motivo,
            },
            acoes: ['republicar'],
          }),
        )
      },
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Despublicar' }))
    expect(await screen.findByLabelText('Motivo')).toBeOnTheScreen()
    expect(screen.getByLabelText('Motivo').props.maxLength).toBe(500)
    await fireEvent.press(screen.getByTestId('comunicado-confirmar-despublicar'))
    expect(await screen.findByText('Informe o motivo.')).toBeOnTheScreen()

    await fireEvent.changeText(screen.getByLabelText('Motivo'), 'Data errada no aviso.')
    await fireEvent.press(screen.getByTestId('comunicado-confirmar-despublicar'))

    expect(
      await screen.findByText('Despublicado por Gabriela Gerente: Data errada no aviso.'),
    ).toBeOnTheScreen()
    expect(codigosDosBotoes()).toEqual(['republicar'])
    expect(screen.queryByLabelText('Motivo')).toBeNull()
    expect(enviados).toBe(2)
    expect(falsa.pedidos.filter((p) => p.rota === DESPUBLICAR).map((p) => p.corpo)).toEqual([
      { motivo: '' },
      { motivo: 'Data errada no aviso.' },
    ])
  })

  it('Fechar esconde o motivo sem enviar', async () => {
    const falsa = await abrirDetalhe()
    await fireEvent.press(screen.getByRole('button', { name: 'Despublicar' }))
    await screen.findByLabelText('Motivo')

    await fireEvent.press(screen.getByTestId('comunicado-fechar-despublicar'))

    expect(screen.queryByLabelText('Motivo')).toBeNull()
    expect(falsa.pedidos.filter((p) => p.rota === DESPUBLICAR)).toHaveLength(0)
  })

  it('403 mostra o texto do código e reconsulta as ações gerais', async () => {
    const falsa = await abrirDetalhe({ [FIXAR]: erroDaApi(403, 'PERMISSION_DENIED') })
    const antes = falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length

    await fireEvent.press(screen.getByRole('button', { name: 'Fixar' }))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length).toBeGreaterThan(antes),
    )
  })
})
