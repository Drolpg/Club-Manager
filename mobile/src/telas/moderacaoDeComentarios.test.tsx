import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, USUARIO_A, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDoFeed,
  COMENTARIOS_DO_COMUNICADO,
  comentarioDoComunicado,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  EDITAR_COMENTARIO,
  ID_DO_COMENTARIO,
  ID_DO_COMUNICADO,
  OCULTAR_COMENTARIO,
  REEXIBIR_COMENTARIO,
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

const DE_OUTRA_PESSOA = { id: '0b9e4f2a-0000-4000-8000-0000000000f3', nome: 'Bia Diretora' }
const DO_USUARIO = { id: USUARIO_A.id, nome: USUARIO_A.nome }
const TESTID = `comentario-${ID_DO_COMENTARIO}`

type Comentario = ReturnType<typeof comentarioDoComunicado>

async function abrirDetalhe(
  comentario: Comentario,
  extras: Record<string, Responder> = {},
  lista: () => Comentario[] = () => [comentario],
) {
  const falsa = apiDoFeed(['ver_feed'], {
    [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado()),
    [COMENTARIOS_DO_COMUNICADO]: () => json(200, { itens: lista(), tem_mais: false }),
    ...extras,
  })
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/comunicado/${ID_DO_COMUNICADO}`))
  await screen.findByTestId(TESTID)
  return falsa
}

function botoesDoComentario(): string[] {
  return screen
    .queryAllByRole('button')
    .map((botao) => String(botao.props.testID ?? ''))
    .filter((id) => new RegExp(`^${TESTID}-(editar|ocultar|reexibir)$`).test(id))
    .map((id) => id.replace(`${TESTID}-`, ''))
}

describe('moderação de comentários (RF-137, RNF-16)', () => {
  it('os botões são os do acoes do comentário, na ordem da API', async () => {
    await abrirDetalhe(
      comentarioDoComunicado({
        acoes: ['reexibir_comentario', 'editar_comentario', 'ocultar_comentario', 'codigo_novo'],
      }),
    )

    expect(botoesDoComentario()).toEqual(['reexibir', 'editar', 'ocultar'])
    expect(screen.getByRole('button', { name: 'Reexibir' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Editar' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Ocultar' })).toBeOnTheScreen()
    expect(screen.queryByText('codigo_novo')).toBeNull()
  })

  it('sem acoes no comentário não há botões', async () => {
    await abrirDetalhe(comentarioDoComunicado({ acoes: [] }))

    expect(botoesDoComentario()).toEqual([])
  })

  it('Editar troca o texto pelo campo, Salvar envia e Cancelar volta', async () => {
    let texto = 'Confirmo presença.'
    const falsa = await abrirDetalhe(
      comentarioDoComunicado({ autor: DO_USUARIO, acoes: ['editar_comentario'] }),
      {
        [EDITAR_COMENTARIO]: async (pedido) => {
          texto = ((await pedido.json()) as { texto: string }).texto
          return json(
            200,
            comentarioDoComunicado({ autor: DO_USUARIO, texto, editado: true, acoes: ['editar_comentario'] }),
          )
        },
      },
      () => [comentarioDoComunicado({ autor: DO_USUARIO, texto, acoes: ['editar_comentario'] })],
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }))
    expect(screen.getByLabelText('Editar comentário').props.value).toBe('Confirmo presença.')
    expect(screen.getByLabelText('Editar comentário').props.maxLength).toBe(2000)
    await fireEvent.changeText(screen.getByLabelText('Editar comentário'), 'Mudei de ideia.')
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Editar comentário')).toBeNull()
    expect(screen.getByText('Confirmo presença.')).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }))
    await fireEvent.changeText(screen.getByLabelText('Editar comentário'), 'Agora confirmo.')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Agora confirmo.')).toBeOnTheScreen()
    expect(screen.getByText(/ · editado$/)).toBeOnTheScreen()
    expect(screen.queryByLabelText('Editar comentário')).toBeNull()
    expect(falsa.pedidos.filter((p) => p.rota === EDITAR_COMENTARIO).map((p) => p.corpo)).toEqual([
      { texto: 'Agora confirmo.' },
    ])
  })

  it('o erro da API na edição aparece abaixo do campo', async () => {
    await abrirDetalhe(comentarioDoComunicado({ autor: DO_USUARIO, acoes: ['editar_comentario'] }), {
      [EDITAR_COMENTARIO]: erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
        texto: ['Informe o comentário.'],
      }),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }))
    await fireEvent.changeText(screen.getByLabelText('Editar comentário'), '')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Informe o comentário.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Editar comentário')).toBeOnTheScreen()
  })

  it('Ocultar o próprio comentário envia na hora, sem motivo', async () => {
    let oculto = false
    const falsa = await abrirDetalhe(
      comentarioDoComunicado({ autor: DO_USUARIO, acoes: ['ocultar_comentario'] }),
      {
        [OCULTAR_COMENTARIO]: () => {
          oculto = true
          return json(200, ocultado(DO_USUARIO, ''))
        },
      },
      () => [
        oculto
          ? ocultado(DO_USUARIO, '')
          : comentarioDoComunicado({ autor: DO_USUARIO, acoes: ['ocultar_comentario'] }),
      ],
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Ocultar' }))

    expect(await screen.findByText('Oculto')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Motivo da ocultação')).toBeNull()
    expect(falsa.pedidos.filter((p) => p.rota === OCULTAR_COMENTARIO).map((p) => p.corpo)).toEqual([{}])
  })

  it('Ocultar o de outra pessoa pede o motivo e a API exige', async () => {
    const falsa = await abrirDetalhe(
      comentarioDoComunicado({ autor: DE_OUTRA_PESSOA, acoes: ['ocultar_comentario'] }),
      {
        [OCULTAR_COMENTARIO]: async (pedido) => {
          const { motivo } = (await pedido.json()) as { motivo?: string }
          return motivo
            ? json(200, ocultado(DE_OUTRA_PESSOA, motivo))
            : erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
                motivo: ['Informe o motivo.'],
              })()
        },
      },
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Ocultar' }))
    expect(falsa.pedidos.filter((p) => p.rota === OCULTAR_COMENTARIO)).toHaveLength(0)
    expect(screen.getByLabelText('Motivo da ocultação').props.maxLength).toBe(500)
    await fireEvent.press(screen.getByTestId(`${TESTID}-confirmar-ocultar`))
    expect(await screen.findByText('Informe o motivo.')).toBeOnTheScreen()

    await fireEvent.changeText(screen.getByLabelText('Motivo da ocultação'), 'Fora de pauta')
    await fireEvent.press(screen.getByTestId(`${TESTID}-confirmar-ocultar`))

    expect(await screen.findByText('Oculto')).toBeOnTheScreen()
    expect(screen.getByText('Motivo: Fora de pauta')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Motivo da ocultação')).toBeNull()
    expect(falsa.pedidos.filter((p) => p.rota === OCULTAR_COMENTARIO).map((p) => p.corpo)).toEqual([
      { motivo: '' },
      { motivo: 'Fora de pauta' },
    ])
  })

  it('ocultar nunca aparece só pela comparação de autor', async () => {
    await abrirDetalhe(comentarioDoComunicado({ autor: DO_USUARIO, acoes: ['editar_comentario'] }))

    expect(botoesDoComentario()).toEqual(['editar'])
    expect(screen.queryByRole('button', { name: 'Ocultar' })).toBeNull()
  })

  it('o de outra pessoa sem ocultar_comentario não tem botão, e com ele pede o motivo', async () => {
    await abrirDetalhe(comentarioDoComunicado({ autor: DE_OUTRA_PESSOA, acoes: [] }))
    expect(botoesDoComentario()).toEqual([])
  })

  it('o de outra pessoa com ocultar_comentario abre o campo do motivo', async () => {
    await abrirDetalhe(
      comentarioDoComunicado({ autor: DE_OUTRA_PESSOA, acoes: ['ocultar_comentario'] }),
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Ocultar' }))

    expect(screen.getByLabelText('Motivo da ocultação')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId(`${TESTID}-cancelar-ocultar`))
    expect(screen.queryByLabelText('Motivo da ocultação')).toBeNull()
    expect(screen.getByRole('button', { name: 'Ocultar' })).toBeOnTheScreen()
  })

  it('Reexibir envia na hora e o comentário volta a visível', async () => {
    let reexibido = false
    const falsa = await abrirDetalhe(
      ocultado(DE_OUTRA_PESSOA, 'Fora de pauta', ['reexibir_comentario']),
      {
        [REEXIBIR_COMENTARIO]: () => {
          reexibido = true
          return json(200, comentarioDoComunicado({ autor: DE_OUTRA_PESSOA, acoes: ['ocultar_comentario'] }))
        },
      },
      () => [
        reexibido
          ? comentarioDoComunicado({ autor: DE_OUTRA_PESSOA, acoes: ['ocultar_comentario'] })
          : ocultado(DE_OUTRA_PESSOA, 'Fora de pauta', ['reexibir_comentario']),
      ],
    )
    expect(screen.getByText('Oculto')).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Reexibir' }))

    await waitFor(() => expect(screen.queryByText('Oculto')).toBeNull())
    expect(screen.queryByText('Motivo: Fora de pauta')).toBeNull()
    expect(botoesDoComentario()).toEqual(['ocultar'])
    expect(falsa.pedidos.filter((p) => p.rota === REEXIBIR_COMENTARIO)).toHaveLength(1)
  })

  it.each([
    [
      'Ocultar',
      'ocultar_comentario',
      OCULTAR_COMENTARIO,
      'COMENTARIO_JA_OCULTO',
      'O comentário já está oculto.',
    ],
    [
      'Reexibir',
      'reexibir_comentario',
      REEXIBIR_COMENTARIO,
      'COMENTARIO_NAO_ESTA_OCULTO',
      'O comentário não está oculto.',
    ],
  ])('422 em %s mostra o texto do código', async (rotulo, acao, rota, codigo, texto) => {
    await abrirDetalhe(comentarioDoComunicado({ autor: DO_USUARIO, acoes: [acao] }), {
      [rota]: erroDaApi(422, codigo),
    })

    await fireEvent.press(screen.getByRole('button', { name: rotulo }))

    expect(await screen.findByText(texto)).toBeOnTheScreen()
  })

  it('403 mostra o texto do código e reconsulta as ações gerais', async () => {
    const falsa = await abrirDetalhe(
      comentarioDoComunicado({ autor: DO_USUARIO, acoes: ['reexibir_comentario'] }),
      { [REEXIBIR_COMENTARIO]: erroDaApi(403, 'PERMISSION_DENIED') },
    )
    const antes = falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length

    await fireEvent.press(screen.getByRole('button', { name: 'Reexibir' }))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length).toBeGreaterThan(antes),
    )
  })
})

function ocultado(autor: { id: string; nome: string }, motivo: string, acoes: string[] = []): Comentario {
  return comentarioDoComunicado({
    autor,
    situacao: 'OCULTO',
    oculto: { em: '2026-12-10T17:00:00-03:00', por: autor, pela_gerencia: false, motivo },
    acoes,
  })
}
