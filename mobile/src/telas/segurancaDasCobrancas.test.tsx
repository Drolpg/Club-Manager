import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  clipboardFalso,
  imagePickerEstado,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  itemDeCobranca,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-clipboard', () => jest.requireActual('@/test/comprovantesFalsos').clipboardFalso)
jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock('expo-document-picker', () => jest.requireActual('@/test/comprovantesFalsos').documentPickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

const ID = '0190e000-0000-7000-8000-000000000301'
const DETALHE = `GET /api/v1/financeiro/cobrancas/${ID}/`
const HISTORICO = `GET /api/v1/financeiro/cobrancas/${ID}/historico/`
const PAGAMENTOS = `POST /api/v1/financeiro/cobrancas/${ID}/pagamentos/`

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function enviosNoCache(): string[] {
  return [...arquivosEnvioEstado.gravados.keys()].filter((k) => k.startsWith('file:///cache/envios/'))
}

async function abrirDetalheComFoto(
  extras: Record<string, Responder> = {},
  titulo = 'Mensalidade de dezembro',
) {
  imagePickerEstado.resultadoCamera = {
    canceled: false,
    assets: [{ uri: 'file:///tmp/sigilo.jpg', width: 1200, height: 900, fileName: 'sigilo.jpg' }],
  }
  const item = itemDeCobranca({ id: ID })
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/minhas-cobrancas/': () => json(200, { itens: [item], tem_mais: false }),
      [DETALHE]: () => json(200, detalheDaCobranca({ id: ID })),
      [HISTORICO]: () => json(200, []),
      ...extras,
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByTestId(`cobranca-${ID}`))
  await screen.findByRole('header', { name: titulo })
  await fireEvent.press(screen.getByRole('button', { name: 'Registrar pagamento' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
  await screen.findByText('Comprovante escolhido: sigilo.jpg')
  return falsa
}

describe('segurança e limpeza de comprovantes das cobranças', () => {
  it('apaga o arquivo de envio ao remover, ao fechar o formulário e ao sair da tela', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined)
    const infoSpy = jest.spyOn(console, 'info').mockImplementation(() => undefined)

    await abrirDetalheComFoto()
    expect(enviosNoCache()).toHaveLength(1)

    // Remover apaga do cache
    await fireEvent.press(screen.getByRole('button', { name: 'Remover' }))
    expect(enviosNoCache()).toEqual([])

    // Escolher de novo e sair da tela apaga no desmonte
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Comprovante escolhido: sigilo.jpg')
    expect(enviosNoCache()).toHaveLength(1)

    await fireEvent.press(screen.getByTestId('cobranca-voltar'))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    await waitFor(() => expect(enviosNoCache()).toEqual([]))

    expect(logSpy).not.toHaveBeenCalled()
    expect(infoSpy).not.toHaveBeenCalled()
  })

  it('um 401 durante o envio apaga envios/ e anexos/ junto com o encerramento da sessão', async () => {
    arquivosEnvioEstado.pastas.add('file:///cache/anexos')
    arquivosEnvioEstado.gravados.set('file:///cache/anexos/antigo.pdf', new Uint8Array([1]))

    await abrirDetalheComFoto({ [PAGAMENTOS]: erroDaApi(401, 'NOT_AUTHENTICATED') })
    expect(enviosNoCache()).toHaveLength(1)

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Sua sessão terminou. Entre de novo.')).toBeOnTheScreen()
    expect(enviosNoCache()).toEqual([])
    expect(arquivosEnvioEstado.gravados.has('file:///cache/anexos/antigo.pdf')).toBe(false)
  })

  it('a abertura seguinte do app limpa restos de envios/ e anexos/ no cache privado', async () => {
    arquivosEnvioEstado.pastas.add('file:///cache/envios')
    arquivosEnvioEstado.gravados.set('file:///cache/envios/resto.jpg', new Uint8Array([9]))
    arquivosEnvioEstado.pastas.add('file:///cache/anexos')
    arquivosEnvioEstado.gravados.set('file:///cache/anexos/resto.pdf', new Uint8Array([9]))

    const falsa = apiFinanceiroFalsa(rotasBaseFinanceiro())
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)

    expect(arquivosEnvioEstado.gravados.size).toBe(0)
    expect(arquivosEnvioEstado.apagadas).toContain('file:///cache/envios')
    expect(arquivosEnvioEstado.apagadas).toContain('file:///cache/anexos')
  })

  it('sair da sessão apaga envios/ e anexos/ no cache privado', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => void botoes?.[1]?.onPress?.())
    arquivosEnvioEstado.pastas.add('file:///cache/envios')
    arquivosEnvioEstado.gravados.set('file:///cache/envios/pendente.jpg', new Uint8Array([1]))
    arquivosEnvioEstado.pastas.add('file:///cache/anexos')
    arquivosEnvioEstado.gravados.set('file:///cache/anexos/recibo.pdf', new Uint8Array([2]))

    const falsa = apiFinanceiroFalsa(rotasBaseFinanceiro())
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    // Recria arquivos após limpeza inicial de abertura para provar limpeza na saída explícita
    arquivosEnvioEstado.pastas.add('file:///cache/envios')
    arquivosEnvioEstado.gravados.set('file:///cache/envios/sessao.jpg', new Uint8Array([3]))
    arquivosEnvioEstado.pastas.add('file:///cache/anexos')
    arquivosEnvioEstado.gravados.set('file:///cache/anexos/sessao.pdf', new Uint8Array([4]))

    await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }))
    await screen.findByLabelText('Nome de usuário ou e-mail')

    expect(enviosNoCache()).toEqual([])
    expect(arquivosEnvioEstado.gravados.size).toBe(0)
    expect(arquivosEnvioEstado.pastas.has('file:///cache/envios')).toBe(false)
    expect(arquivosEnvioEstado.pastas.has('file:///cache/anexos')).toBe(false)
  })

  it(
    'renderiza marcação HTML como texto, não grava log nos fluxos e não lê área de transferência',
    async () => {
    const espioes = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel).mockImplementation(() => undefined),
    )
    const marcado = '<img src=x onerror=alert(1)>'
    await abrirDetalheComFoto(
      {
        [DETALHE]: () =>
          json(200, detalheDaCobranca({ id: ID, descricao: marcado, acoes: ['registrar_pagamento'] })),
        [PAGAMENTOS]: () =>
          json(201, detalheDaCobranca({ id: ID, descricao: marcado, situacao: 'EM_VALIDACAO', acoes: [] })),
      },
      marcado,
    )

    expect(screen.getByRole('header', { name: marcado })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Copiar código Pix' }))
    expect(await screen.findByText('Código Pix copiado.')).toBeOnTheScreen()
    expect(clipboardFalso.leituras).toBe(0)

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Pronto: a cobrança foi atualizada.')).toBeOnTheScreen()

    const escrito = espioes.flatMap((e) => e.mock.calls.flat().map(String)).join('\n')
    expect(escrito).not.toContain('sigilo.jpg')
    expect(escrito).not.toContain('br.gov.bcb.pix')
    expect(escrito).not.toContain(ID)
  })
})
