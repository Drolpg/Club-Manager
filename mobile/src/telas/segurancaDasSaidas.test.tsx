import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  imagePickerEstado,
  imagePickerFalso,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  detalheDaSaidaFalso,
  envioFalso,
  rotasDoDetalheDaSaida,
  SAIDA_ID,
  type DetalheDaSaidaFalso,
} from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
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

const BASE = `/api/v1/financeiro/saidas/${SAIDA_ID}`
const ENVIAR = `POST ${BASE}/envios/`
const PRESTAR = `POST ${BASE}/prestacoes/`
const DEVOLVER = `POST ${BASE}/devolucoes/`
const FOTO = { uri: 'file:///tmp/sigilo.jpg', width: 1200, height: 900, fileName: 'sigilo.jpg' }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
})

afterEach(() => {
  jest.restoreAllMocks()
})

function enviosNoCache(): string[] {
  return [...arquivosEnvioEstado.gravados.keys()].filter((k) => k.startsWith('file:///cache/envios/'))
}

async function abrirDetalhe(detalhe: DetalheDaSaidaFalso, extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...rotasDoDetalheDaSaida(detalhe),
      [ENVIAR]: () => json(201, detalheDaSaidaFalso()),
      [PRESTAR]: () => json(201, detalheDaSaidaFalso()),
      [DEVOLVER]: () => json(201, {}),
      ...extras,
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/saida/${SAIDA_ID}`))
  await screen.findByTestId('detalhe-da-saida')
  return falsa
}

async function escolherFoto() {
  await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
  await screen.findByText('Comprovante escolhido: sigilo.jpg')
}

describe('segurança e limpeza dos comprovantes da saída (RNF-17, ADR-025)', () => {
  it('apaga envios/ ao remover, depois do envio, ao fechar e ao sair da tela', async () => {
    await abrirDetalhe(detalheDaSaidaFalso({ acoes: ['enviar_recurso', 'prestar_contas'] }))
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar recurso' }))
    await fireEvent.changeText(screen.getByLabelText('Valor enviado (R$)'), '300')

    await escolherFoto()
    await fireEvent.press(screen.getByRole('button', { name: 'Remover' }))
    expect(enviosNoCache()).toEqual([])

    await escolherFoto()
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    await screen.findByText('Pronto: a saída foi atualizada.')
    expect(enviosNoCache()).toEqual([])

    await fireEvent.press(screen.getByRole('button', { name: 'Prestar contas' }))
    await escolherFoto()
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    await waitFor(() => expect(enviosNoCache()).toEqual([]))

    await fireEvent.press(screen.getByRole('button', { name: 'Prestar contas' }))
    await escolherFoto()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    await waitFor(() => expect(enviosNoCache()).toEqual([]))
  })

  it('trocar de ação apaga a cópia do formulário anterior', async () => {
    await abrirDetalhe(detalheDaSaidaFalso({ acoes: ['enviar_recurso', 'prestar_contas'] }))
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar recurso' }))
    await escolherFoto()

    await fireEvent.press(screen.getByRole('button', { name: 'Prestar contas' }))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    await waitFor(() => expect(enviosNoCache()).toEqual([]))
  })

  it('um 401 no envio apaga envios/ e anexos/ junto com o fim da sessão', async () => {
    arquivosEnvioEstado.pastas.add('file:///cache/anexos')
    arquivosEnvioEstado.gravados.set('file:///cache/anexos/antigo.pdf', new Uint8Array([1]))
    await abrirDetalhe(detalheDaSaidaFalso({ acoes: ['enviar_recurso'] }), {
      [ENVIAR]: erroDaApi(401, 'NOT_AUTHENTICATED'),
    })
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar recurso' }))
    await fireEvent.changeText(screen.getByLabelText('Valor enviado (R$)'), '300')
    await escolherFoto()

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Sua sessão terminou. Entre de novo.')).toBeOnTheScreen()
    expect(enviosNoCache()).toEqual([])
    expect(arquivosEnvioEstado.gravados.has('file:///cache/anexos/antigo.pdf')).toBe(false)
  })

  it('a foto recuperada abre o formulário da primeira ação com comprovante, na ordem de acoes', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
    await abrirDetalhe(detalheDaSaidaFalso({ acoes: ['liquidar', 'prestar_contas', 'devolver_sobra'] }))

    expect(await screen.findByLabelText('Total gasto (R$)')).toBeOnTheScreen()
    expect(screen.getByText('Comprovante escolhido: sigilo.jpg')).toBeOnTheScreen()
    expect(enviosNoCache()).toHaveLength(1)
  })

  it('a foto que o sistema perdeu avisa no formulário', async () => {
    imagePickerEstado.resultadoPendente = { code: 'ERR', message: 'perdida' }
    await abrirDetalhe(detalheDaSaidaFalso({ acoes: ['enviar_recurso'] }))

    expect(await screen.findByText('A foto não chegou. Tente de novo.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Valor enviado (R$)')).toBeOnTheScreen()
  })

  it('a devolução da sobra apaga envios/ depois do envio e ao fechar', async () => {
    await abrirDetalhe(detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes: ['devolver_sobra'] }))
    await fireEvent.press(screen.getByRole('button', { name: 'Devolver sobra' }))
    await escolherFoto()
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    await waitFor(() => expect(enviosNoCache()).toEqual([]))

    await fireEvent.press(screen.getByRole('button', { name: 'Devolver sobra' }))
    await fireEvent.changeText(screen.getByLabelText('Valor devolvido (R$)'), '50')
    await escolherFoto()
    expect(enviosNoCache()).toHaveLength(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    await screen.findByText('Devolução registrada.')
    expect(enviosNoCache()).toEqual([])
  })

  it('a foto recuperada abre a devolução da sobra quando ela é a primeira com comprovante', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
    await abrirDetalhe(detalheDaSaidaFalso({ acoes: ['estornar', 'devolver_sobra', 'prestar_contas'] }))

    expect(await screen.findByLabelText('Valor devolvido (R$)')).toBeOnTheScreen()
    expect(screen.getByText('Comprovante escolhido: sigilo.jpg')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Total gasto (R$)')).toBeNull()
  })

  it('sem ação com comprovante, não procura foto pendente', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
    await abrirDetalhe(detalheDaSaidaFalso({ acoes: ['liquidar'] }))

    expect(imagePickerFalso.getPendingResultAsync).not.toHaveBeenCalled()
  })

  it('envia o token e no-store, mostra marcação como texto e não grava log com dados', async () => {
    const espioes = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel).mockImplementation(() => undefined),
    )
    const marcado = '<img src=x onerror=alert(1)>'
    const envio = envioFalso()
    const falsa = await abrirDetalhe(
      detalheDaSaidaFalso({ descricao: marcado, acoes: ['enviar_recurso'], envios: [envio] }),
      {
        [`GET ${BASE}/envios/${envio.id}/comprovante/`]: () =>
          new Response(new Uint8Array([37, 80]).buffer, { headers: { 'Content-Type': 'application/pdf' } }),
      },
    )
    expect(screen.getByRole('header', { name: marcado })).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir comprovante do envio (ted.pdf)' }))
    await waitFor(() => expect(arquivosEnvioEstado.visualizados).toHaveLength(1))
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar recurso' }))
    await fireEvent.changeText(screen.getByLabelText('Valor enviado (R$)'), '300')
    await escolherFoto()
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    await screen.findByText('Pronto: a saída foi atualizada.')

    const daSaida = falsa.fetch.mock.calls
      .map(([pedido]) => pedido)
      .filter((pedido) => new URL(pedido.url).pathname.startsWith(BASE))
    expect(daSaida.length).toBeGreaterThan(3)
    for (const pedido of daSaida) {
      expect(pedido.headers.get('Authorization')).toBe('Bearer cma_guardado')
      expect(pedido.headers.get('Cache-Control')).toBe('no-store')
    }
    const escrito = espioes.flatMap((e) => e.mock.calls.flat().map(String)).join('\n')
    expect(escrito).not.toContain('sigilo.jpg')
    expect(escrito).not.toContain('cma_guardado')
  })
})
