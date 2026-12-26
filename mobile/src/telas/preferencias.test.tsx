import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { onlineManager } from '@tanstack/react-query'
import { Linking } from 'react-native'

import {
  apiFalsa,
  erroDaApi,
  json,
  semConteudo,
  sessaoAtual,
  type Responder,
} from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { definirNotificacoes, limparNotificacoes, sistemaFalso } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const PREFERENCIAS = 'GET /api/v1/notificacoes/preferencias/'
const SALVAR = 'PUT /api/v1/notificacoes/preferencias/'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirNotificacoes({ permissao: 'concedida' })
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function api(extras: Record<string, Responder> = {}) {
  const atuais = { aviso_na_tela: true, email_informativos: false, push: true }
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
    'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 0, mais_recente_id: null }),
    'POST /api/v1/notificacoes/aparelhos/': semConteudo,
    [PREFERENCIAS]: () => json(200, atuais),
    [SALVAR]: async (pedido) => {
      Object.assign(atuais, await pedido.json())
      return json(200, atuais)
    },
    ...extras,
  })
}

async function abrirMais(falsa: ReturnType<typeof apiFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
  await screen.findByText('Conta')
}

function chave(nome: string) {
  return screen.getByRole('switch', { name: nome })
}

function pedidos(falsa: ReturnType<typeof apiFalsa>, rota: string) {
  return falsa.pedidos.filter((pedido) => pedido.rota === rota)
}

describe('preferências de notificação em Mais', () => {
  it('mostra as duas chaves com os valores da API, as ajudas do catálogo e não o aviso na tela', async () => {
    await abrirMais(api())
    expect(await screen.findByRole('switch', { name: 'Push no celular' })).toBeChecked()
    expect(chave('E-mail de avisos informativos')).not.toBeChecked()
    expect(screen.getByRole('header', { name: 'Notificações' })).toBeOnTheScreen()
    const ajudaDoPush = 'Vale para todos os seus aparelhos. A notificação continua na caixa.'
    expect(screen.getByText(ajudaDoPush)).toBeOnTheScreen()
    expect(screen.getByText('Os avisos que pedem a sua ação sempre chegam por e-mail.')).toBeOnTheScreen()
    expect(screen.queryByText(/na tela/i)).toBeNull()
    expect(screen.getAllByRole('switch')).toHaveLength(2)
  })

  it('tocar numa chave envia só ela e, com sucesso, mantém o novo valor', async () => {
    const falsa = api()
    await abrirMais(falsa)
    await screen.findByRole('switch', { name: 'Push no celular' })
    await fireEvent(chave('Push no celular'), 'valueChange', false)
    await waitFor(() => expect(pedidos(falsa, SALVAR)).toHaveLength(1))
    expect(pedidos(falsa, SALVAR)[0]?.corpo).toEqual({ push: false })
    await waitFor(() => expect(chave('Push no celular')).not.toBeChecked())
    await fireEvent(chave('E-mail de avisos informativos'), 'valueChange', true)
    await waitFor(() => expect(pedidos(falsa, SALVAR)).toHaveLength(2))
    expect(pedidos(falsa, SALVAR)[1]?.corpo).toEqual({ email_informativos: true })
    await waitFor(() => expect(chave('E-mail de avisos informativos')).toBeChecked())
  })

  it('com falha, a chave volta ao valor anterior e aparece o texto do catálogo', async () => {
    const falsa = api({ [SALVAR]: erroDaApi(400, 'MUITAS_TENTATIVAS') })
    await abrirMais(falsa)
    await screen.findByRole('switch', { name: 'Push no celular' })
    await fireEvent(chave('Push no celular'), 'valueChange', false)
    expect(
      await screen.findByText('Muitas tentativas. Espere alguns minutos e tente de novo.'),
    ).toBeOnTheScreen()
    expect(chave('Push no celular')).toBeChecked()
  })

  it('a falha ao ler esconde as chaves sem texto e é refeita quando Mais ganha o foco de novo', async () => {
    let falhar = true
    const atuais = { aviso_na_tela: true, email_informativos: true, push: true }
    const falsa = api({
      [PREFERENCIAS]: () => (falhar ? erroDaApi(500, 'ERRO_INTERNO')() : json(200, atuais)),
    })
    await abrirMais(falsa)
    await waitFor(() => expect(pedidos(falsa, PREFERENCIAS)).toHaveLength(1))
    expect(screen.queryAllByRole('switch')).toHaveLength(0)
    expect(screen.queryByText('Algo deu errado. Tente de novo.')).toBeNull()
    falhar = false
    await fireEvent.press(screen.getByRole('tab', { name: 'Início' }))
    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    expect(await screen.findByRole('switch', { name: 'Push no celular' })).toBeChecked()
    expect(pedidos(falsa, PREFERENCIAS)).toHaveLength(2)
  })

  it('a leitura que deu certo não é refeita ao voltar a Mais', async () => {
    const falsa = api()
    await abrirMais(falsa)
    await screen.findByRole('switch', { name: 'Push no celular' })
    await fireEvent.press(screen.getByRole('tab', { name: 'Início' }))
    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    expect(pedidos(falsa, PREFERENCIAS)).toHaveLength(1)
  })

  it('com a permissão ainda pedível, mostra o bloqueio e "Permitir notificações", que pede', async () => {
    definirNotificacoes({ permissao: 'pode_pedir' })
    await abrirMais(api())
    expect(await screen.findByText('As notificações estão bloqueadas neste aparelho.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Permitir notificações' }))
    await waitFor(() => expect(sistemaFalso.pedirPermissao).toHaveBeenCalledTimes(1))
    await waitFor(() =>
      expect(screen.queryByText('As notificações estão bloqueadas neste aparelho.')).toBeNull(),
    )
  })

  it('com a permissão bloqueada, "Abrir configurações" abre as configurações do app no sistema', async () => {
    definirNotificacoes({ permissao: 'bloqueada' })
    const abrir = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined)
    await abrirMais(api())
    expect(await screen.findByText('As notificações estão bloqueadas neste aparelho.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Permitir notificações' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir configurações' }))
    expect(abrir).toHaveBeenCalledTimes(1)
  })

  it('com a permissão concedida, não mostra o estado da permissão', async () => {
    await abrirMais(api())
    await screen.findByRole('switch', { name: 'Push no celular' })
    expect(screen.queryByText('As notificações estão bloqueadas neste aparelho.')).toBeNull()
  })

  it('sem o push no build, mostra as chaves e a frase de indisponível, sem a permissão', async () => {
    definirNotificacoes({ disponivel: false })
    await abrirMais(api())
    expect(await screen.findByText('O push não está disponível nesta versão do app.')).toBeOnTheScreen()
    expect(await screen.findByRole('switch', { name: 'Push no celular' })).toBeOnTheScreen()
    expect(screen.queryByText('As notificações estão bloqueadas neste aparelho.')).toBeNull()
  })

  it('sem rede, as chaves ficam bloqueadas', async () => {
    await abrirMais(api())
    await screen.findByRole('switch', { name: 'Push no celular' })
    await act(async () => {
      definirRede(false)
      onlineManager.setOnline(false)
    })
    await waitFor(() => expect(chave('Push no celular')).toBeDisabled())
    expect(chave('E-mail de avisos informativos')).toBeDisabled()
  })
})
