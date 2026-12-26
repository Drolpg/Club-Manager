import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDoFeed,
  COMENTAR,
  COMENTARIOS_DO_COMUNICADO,
  comentarioDoComunicado,
  comunicadoDaLista,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  ID_DO_COMUNICADO,
  LISTA_DO_FEED,
  servidorDeComentarios,
} from '@/test/comunicadosFalsos'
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

const PRIMEIRO = comentarioDoComunicado({ id: 'com-1', texto: 'Primeiro comentário.' })
const SEGUNDO = comentarioDoComunicado({
  id: 'com-2',
  texto: 'Segundo comentário.',
  criado_em: '2026-12-10T16:45:00-03:00',
})
const TERCEIRO = comentarioDoComunicado({ id: 'com-3', texto: 'Terceiro comentário.' })

type Servidor = ReturnType<typeof servidorDeComentarios>

function apiComComentarios(servidor: Servidor, acoes: string[] = ['reagir', 'comentar']) {
  return apiDoFeed(['ver_feed'], {
    [LISTA_DO_FEED]: () =>
      json(200, {
        fixados: [],
        itens: [comunicadoDaLista({ total_de_comentarios: servidor.itens.length })],
        tem_mais: false,
      }),
    [DETALHE_DO_COMUNICADO]: () =>
      json(200, detalheDoComunicado({ acoes, total_de_comentarios: servidor.itens.length })),
    [COMENTARIOS_DO_COMUNICADO]: servidor.listar,
    [COMENTAR]: servidor.comentar,
  })
}

async function abrirDetalhe(falsa: ReturnType<typeof apiComComentarios>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/comunicado/${ID_DO_COMUNICADO}`))
  await screen.findByTestId('detalhe-do-comunicado')
}

function idsDosComentarios(): string[] {
  return screen.queryAllByTestId(/^comentario-[a-z0-9]+-\d+$/).map((item) => String(item.props.testID))
}

describe('comentários do comunicado (RF-167, RF-136, RNF-07)', () => {
  it('lista do mais antigo para o mais novo e carrega mais pelo cursor', async () => {
    const servidor = servidorDeComentarios([PRIMEIRO, SEGUNDO, TERCEIRO], 2)
    await abrirDetalhe(apiComComentarios(servidor))

    expect(await screen.findByText('Segundo comentário.')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Comentários' })).toBeOnTheScreen()
    expect(idsDosComentarios()).toEqual(['comentario-com-1', 'comentario-com-2'])
    expect(screen.getByText('Bia Diretora · 10/12/2026 16:45')).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais comentários' }))

    expect(await screen.findByText('Terceiro comentário.')).toBeOnTheScreen()
    expect(idsDosComentarios()).toEqual(['comentario-com-1', 'comentario-com-2', 'comentario-com-3'])
    expect(servidor.pedidos).toEqual([null, 'com-2'])
    expect(screen.queryByRole('button', { name: 'Carregar mais comentários' })).toBeNull()
  })

  it('pede 20 comentários por vez', async () => {
    const servidor = servidorDeComentarios([PRIMEIRO])
    const falsa = apiComComentarios(servidor)
    await abrirDetalhe(falsa)
    await screen.findByText('Primeiro comentário.')

    const pedido = falsa.pedidos.find((p) => p.rota === COMENTARIOS_DO_COMUNICADO)
    expect(pedido?.parametros.get('limite')).toBe('20')
  })

  it('mostra editado, Oculto e o motivo, com o texto como texto', async () => {
    const bruto = 'Com <b>marcação</b>\nsegunda linha'
    const servidor = servidorDeComentarios([
      comentarioDoComunicado({ id: 'com-1', texto: bruto, editado: true }),
      comentarioDoComunicado({
        id: 'com-2',
        texto: 'Fora do assunto.',
        situacao: 'OCULTO',
        oculto: {
          em: '2026-12-10T17:00:00-03:00',
          por: { id: 'u-9', nome: 'Gabriela Gerente' },
          pela_gerencia: true,
          motivo: 'Fora de pauta',
        },
      }),
      comentarioDoComunicado({
        id: 'com-3',
        texto: 'Ocultado pelo autor.',
        situacao: 'OCULTO',
        oculto: { em: null, por: null, pela_gerencia: false, motivo: '' },
      }),
    ])
    await abrirDetalhe(apiComComentarios(servidor))

    expect(await screen.findByText(bruto)).toBeOnTheScreen()
    expect(screen.getByText('Bia Diretora · 10/12/2026 15:00 · editado')).toBeOnTheScreen()
    expect(screen.getAllByText('Oculto')).toHaveLength(2)
    expect(screen.getByText('Motivo: Fora de pauta')).toBeOnTheScreen()
    expect(screen.queryByText('Motivo:')).toBeNull()
    expect(screen.queryAllByText(/^Motivo:/)).toHaveLength(1)
  })

  it('sem comentários mostra a mensagem', async () => {
    await abrirDetalhe(apiComComentarios(servidorDeComentarios()))

    expect(await screen.findByText('Nenhum comentário ainda.')).toBeOnTheScreen()
  })

  it('a falha da lista de comentários mostra o texto do erro', async () => {
    const falsa = apiDoFeed(['ver_feed'], {
      [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado()),
      [COMENTARIOS_DO_COMUNICADO]: erroDaApi(500, 'ERRO_NOS_COMENTARIOS', 'Os comentários não carregaram.'),
    })
    await abrirDetalhe(falsa)

    expect(await screen.findByText('Os comentários não carregaram.')).toBeOnTheScreen()
    expect(screen.queryByText('Nenhum comentário ainda.')).toBeNull()
  })

  it('com comentar em acoes há o campo e o botão, e sem comentar não há', async () => {
    await abrirDetalhe(apiComComentarios(servidorDeComentarios(), ['reagir', 'comentar']))
    expect(await screen.findByLabelText('Seu comentário')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Comentar' })).toBeOnTheScreen()
    expect(screen.getByLabelText('Seu comentário').props.maxLength).toBe(2000)
  })

  it('sem comentar em acoes não há campo nem botão', async () => {
    await abrirDetalhe(apiComComentarios(servidorDeComentarios([PRIMEIRO]), ['reagir']))
    await screen.findByText('Primeiro comentário.')

    expect(screen.queryByLabelText('Seu comentário')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Comentar' })).toBeNull()
  })

  it('comentar envia o texto, esvazia o campo e o novo aparece na ordem certa', async () => {
    const servidor = servidorDeComentarios([PRIMEIRO])
    const falsa = apiComComentarios(servidor)
    await abrirDetalhe(falsa)
    await screen.findByText('Primeiro comentário.')

    await fireEvent.changeText(screen.getByLabelText('Seu comentário'), 'Concordo com a pauta.')
    await fireEvent.press(screen.getByRole('button', { name: 'Comentar' }))

    expect(await screen.findByText('Concordo com a pauta.')).toBeOnTheScreen()
    expect(idsDosComentarios()).toEqual(['comentario-com-1', 'comentario-novo-2'])
    expect(screen.getByLabelText('Seu comentário').props.value).toBe('')
    expect(falsa.pedidos.filter((p) => p.rota === COMENTAR).map((p) => p.corpo)).toEqual([
      { texto: 'Concordo com a pauta.' },
    ])
    expect(servidor.pedidos).toEqual([null, null])
  })

  it('com mais páginas o novo não aparece fora de ordem', async () => {
    const servidor = servidorDeComentarios([PRIMEIRO, SEGUNDO], 1)
    await abrirDetalhe(apiComComentarios(servidor))
    await screen.findByText('Primeiro comentário.')

    await fireEvent.changeText(screen.getByLabelText('Seu comentário'), 'Chegou depois.')
    await fireEvent.press(screen.getByRole('button', { name: 'Comentar' }))
    await waitFor(() => expect(servidor.pedidos).toEqual([null, null]))

    expect(screen.queryByText('Chegou depois.')).toBeNull()
    expect(idsDosComentarios()).toEqual(['comentario-com-1'])
    await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais comentários' }))
    await screen.findByText('Segundo comentário.')
    await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais comentários' }))
    expect(await screen.findByText('Chegou depois.')).toBeOnTheScreen()
    expect(idsDosComentarios()).toEqual(['comentario-com-1', 'comentario-com-2', 'comentario-novo-3'])
  })

  it('o total de comentários acompanha no detalhe e no feed', async () => {
    const servidor = servidorDeComentarios([PRIMEIRO])
    const falsa = apiComComentarios(servidor)
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    expect(await screen.findByText('1 comentário')).toBeOnTheScreen()

    await fireEvent.press(await screen.findByTestId(`comunicado-${ID_DO_COMUNICADO}`))
    await fireEvent.changeText(await screen.findByLabelText('Seu comentário'), 'Mais um.')
    await fireEvent.press(screen.getByRole('button', { name: 'Comentar' }))
    await screen.findByText('Mais um.')
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === DETALHE_DO_COMUNICADO)).toHaveLength(2),
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))

    expect(await screen.findByText('2 comentários')).toBeOnTheScreen()
  })

  it('puxar para atualizar consulta o detalhe e os comentários de novo', async () => {
    const servidor = servidorDeComentarios([PRIMEIRO])
    const falsa = apiComComentarios(servidor)
    await abrirDetalhe(falsa)
    await screen.findByText('Primeiro comentário.')

    await act(async () => screen.getByTestId('detalhe-do-comunicado').props.refreshControl.props.onRefresh())

    await waitFor(() => expect(servidor.pedidos).toHaveLength(2))
    expect(falsa.pedidos.filter((p) => p.rota === DETALHE_DO_COMUNICADO)).toHaveLength(2)
  })

  it('o erro da API aparece abaixo do campo e o digitado fica', async () => {
    const servidor = servidorDeComentarios()
    const falsa = apiComComentarios(servidor)
    falsa.rotas[COMENTAR] = erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
      texto: ['Informe o comentário.'],
    })
    await abrirDetalhe(falsa)

    await fireEvent.changeText(await screen.findByLabelText('Seu comentário'), '   ')
    await fireEvent.press(screen.getByRole('button', { name: 'Comentar' }))

    expect(await screen.findByText('Informe o comentário.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Seu comentário').props.value).toBe('   ')
  })

  it('403 mostra o texto do código', async () => {
    const falsa = apiComComentarios(servidorDeComentarios())
    falsa.rotas[COMENTAR] = erroDaApi(403, 'PERMISSION_DENIED')
    await abrirDetalhe(falsa)

    await fireEvent.changeText(await screen.findByLabelText('Seu comentário'), 'Posso?')
    await fireEvent.press(screen.getByRole('button', { name: 'Comentar' }))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
  })
})
