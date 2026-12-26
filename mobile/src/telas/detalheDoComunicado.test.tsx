import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDoFeed,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  documentoDoComunicado,
  ID_DO_COMUNICADO,
} from '@/test/comunicadosFalsos'
import { DETALHE_DO_DOCUMENTO, detalheDoDocumento, ID_DO_DOCUMENTO } from '@/test/documentosFalsos'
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

async function abrirDetalhe(resposta: () => Response, extras: Record<string, () => Response> = {}) {
  const falsa = apiDoFeed(['ver_feed'], { [DETALHE_DO_COMUNICADO]: resposta, ...extras })
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/comunicado/${ID_DO_COMUNICADO}`))
  return falsa
}

function codigosDosBotoes(): string[] {
  return screen
    .queryAllByRole('button')
    .map((botao) => String(botao.props.testID ?? ''))
    .filter((id) => id.startsWith('comunicado-acao-'))
    .map((id) => id.replace('comunicado-acao-', ''))
}

describe('detalhe do comunicado (RF-167, RNF-07, RNF-16)', () => {
  it('mostra os dados, o texto e os documentos que abrem o detalhe do documento', async () => {
    await abrirDetalhe(
      () =>
        json(
          200,
          detalheDoComunicado({
            tipo: 'PAUTA',
            titulo: 'Pauta da assembleia',
            texto: 'Primeiro ponto da ordem do dia.',
            publicado_em: '2026-12-10T14:30:00-03:00',
            editado: true,
            fixado: true,
            documentos: [
              documentoDoComunicado({ id: ID_DO_DOCUMENTO }),
              documentoDoComunicado({ id: 'd-2', titulo: 'Ata anterior', situacao: 'ARQUIVADO' }),
            ],
          }),
        ),
      { [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento()) },
    )

    expect(await screen.findByRole('header', { name: 'Pauta da assembleia' })).toBeOnTheScreen()
    const tela = within(await screen.findByTestId('detalhe-do-comunicado'))
    expect(tela.getByText('Pauta · Carlos Autor · 10/12/2026 14:30 · editado · fixado')).toBeOnTheScreen()
    expect(tela.getByText('Primeiro ponto da ordem do dia.')).toBeOnTheScreen()
    expect(tela.getByRole('header', { name: 'Documentos' })).toBeOnTheScreen()
    expect(tela.getByText('Ata anterior')).toBeOnTheScreen()
    expect(tela.getByText('Arquivado')).toBeOnTheScreen()

    await fireEvent.press(tela.getByTestId(`comunicado-documento-${ID_DO_DOCUMENTO}`))

    expect(await screen.findByRole('header', { name: 'Estatuto do clube' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('header', { name: 'Pauta da assembleia' })).toBeOnTheScreen()
  })

  it('sem documentos, a seção não aparece', async () => {
    await abrirDetalhe(() => json(200, detalheDoComunicado()))
    const tela = within(await screen.findByTestId('detalhe-do-comunicado'))

    expect(tela.queryByRole('header', { name: 'Documentos' })).toBeNull()
  })

  it('o texto inteiro aparece como texto, com as quebras de linha', async () => {
    const bruto = 'Primeira linha com <b>negrito?</b>\n<script>alert(1)</script>\nÚltima linha'
    await abrirDetalhe(() => json(200, detalheDoComunicado({ texto: bruto })))

    expect(await screen.findByText(bruto)).toBeOnTheScreen()
    expect(screen.getByTestId('comunicado-texto').props.children).toBe(bruto)
  })

  it('mostra quem despublicou e o motivo', async () => {
    await abrirDetalhe(() =>
      json(
        200,
        detalheDoComunicado({
          situacao: 'DESPUBLICADO',
          despublicado: {
            em: '2026-12-11T09:00:00-03:00',
            por: { id: 'u-9', nome: 'Gabriela Gerente' },
            motivo: 'Data errada no aviso.',
          },
        }),
      ),
    )

    expect(
      await screen.findByText('Despublicado por Gabriela Gerente: Data errada no aviso.'),
    ).toBeOnTheScreen()
  })

  it('sem a pessoa que despublicou, o aviso diz "alguém", como o site', async () => {
    await abrirDetalhe(() =>
      json(
        200,
        detalheDoComunicado({
          situacao: 'DESPUBLICADO',
          despublicado: { em: null, por: null, motivo: 'Aviso repetido.' },
        }),
      ),
    )

    expect(await screen.findByText('Despublicado por alguém: Aviso repetido.')).toBeOnTheScreen()
  })

  it('sem despublicação, não há aviso de despublicado', async () => {
    await abrirDetalhe(() => json(200, detalheDoComunicado()))
    await screen.findByTestId('detalhe-do-comunicado')

    expect(screen.queryByText(/^Despublicado por/)).toBeNull()
  })

  it('os botões são os de acoes, na ordem da API, sem reagir, comentar nem código desconhecido', async () => {
    await abrirDetalhe(() =>
      json(
        200,
        detalheDoComunicado({
          acoes: [
            'editar_comunicado',
            'despublicar',
            'fixar',
            'reagir',
            'retirar_reacao',
            'comentar',
            'novo',
          ],
        }),
      ),
    )
    await screen.findByTestId('detalhe-do-comunicado')

    expect(codigosDosBotoes()).toEqual(['editar_comunicado', 'despublicar', 'fixar'])
    expect(screen.getByRole('button', { name: 'Editar comunicado' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Despublicar' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Fixar' })).toBeOnTheScreen()
    expect(screen.queryByText('novo')).toBeNull()
  })

  it('sem nenhuma ação de gestão, não há botão de ação', async () => {
    await abrirDetalhe(() => json(200, detalheDoComunicado({ acoes: ['reagir', 'comentar'] })))
    await screen.findByTestId('detalhe-do-comunicado')

    expect(codigosDosBotoes()).toEqual([])
  })

  it('um comunicado recusado mostra o texto do código', async () => {
    await abrirDetalhe(erroDaApi(403, 'PERMISSION_DENIED'))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    expect(screen.queryByTestId('detalhe-do-comunicado')).toBeNull()
  })

  it('um comunicado que não existe mostra "Não encontrado."', async () => {
    await abrirDetalhe(erroDaApi(404, 'NOT_FOUND'))

    expect(await screen.findByText(/^Não encontrado\. Volte/)).toBeOnTheScreen()
    expect(screen.queryByTestId('detalhe-do-comunicado')).toBeNull()
  })
})
