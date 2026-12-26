// A captura fica bloqueada só onde há convite, token ou senha, e é liberada ao sair de lá (ADR-027).
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Alert, type AlertButton } from 'react-native'

import { apiFalsa, json, respostaDeLogin, semConteudo, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { capturasBloqueadas } from '@/test/protecaoFalsa'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirConvites,
  apiDaAdministracao,
  convite,
  conviteGerado,
  CONVITES,
  GERAR_CONVITE,
  idDoConvite,
  LINK_DO_CONVITE,
  listaDeConvites,
  rotaDeRegenerar,
  rotaDeRevogar,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-device', () => ({ modelName: 'Pixel 8' }))
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-0000000000d4' }))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
})

afterEach(() => {
  jest.restoreAllMocks()
})

const bloqueadas = () => [...capturasBloqueadas]
const tocar = async (nome: string) => fireEvent.press(await screen.findByRole('button', { name: nome }))

function rotas(extra: Record<string, Responder> = {}) {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: '' }),
    'POST /api/v1/acesso/app/convites/consultar/': semConteudo,
    'POST /api/v1/acesso/app/cadastros/': () => json(201, { situacao: 'AGUARDANDO_VERIFICACAO' }),
    'POST /api/v1/acesso/app/verificacoes/': semConteudo,
    'POST /api/v1/acesso/app/senhas/redefinir/': semConteudo,
    'POST /api/v1/acesso/app/sessao/': respostaDeLogin(),
    'POST /api/v1/notificacoes/aparelhos/': semConteudo,
    'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 0 }),
    ...extra,
  })
}

async function colar(link: string) {
  await tocar('Tenho um convite ou um link')
  await fireEvent.changeText(await screen.findByLabelText('Link'), link)
  await tocar('Continuar')
}

describe('captura bloqueada nas telas do acesso', () => {
  it('na entrada, com liberação em "Esqueci a senha" e bloqueio de novo na volta', async () => {
    await abrirApp(rotas())
    await screen.findByTestId('entrada-botao-entrar')
    expect(bloqueadas()).toEqual(['entrar'])

    await tocar('Esqueci a senha')
    await screen.findByLabelText('E-mail')
    expect(bloqueadas()).toEqual([])

    await act(async () => router.back())
    expect(bloqueadas()).toEqual(['entrar'])
  })

  it('em "Abrir um link"', async () => {
    await abrirApp(rotas())
    await tocar('Tenho um convite ou um link')
    await screen.findByLabelText('Link')
    expect(bloqueadas()).toEqual(['abrir-link'])

    await tocar('Voltar')
    expect(bloqueadas()).toEqual(['entrar'])
  })

  it('no cadastro, com liberação em "Verifique o e-mail"', async () => {
    await abrirApp(rotas())
    await colar('https://clube.exemplo.org/convite/token-do-convite')
    await fireEvent.changeText(await screen.findByLabelText('Nome'), 'Carla Convidada')
    expect(bloqueadas()).toEqual(['cadastro'])

    await fireEvent.changeText(screen.getByLabelText('Nome de usuário'), 'carla')
    await fireEvent.changeText(screen.getByLabelText('Telefone'), '11988887777')
    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'carla@example.org')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-do-cadastro-1')
    await tocar('Cadastrar')
    await screen.findByRole('button', { name: 'Colar o link de verificação' })
    expect(bloqueadas()).toEqual([])
  })

  it('na verificação do e-mail', async () => {
    await abrirApp(rotas())
    await colar('https://clube.exemplo.org/verificar/token-de-verificacao')
    await screen.findByRole('button', { name: 'Entrar' })
    expect(bloqueadas()).toEqual(['verificacao'])

    await tocar('Entrar')
    await screen.findByTestId('entrada-botao-entrar')
    expect(bloqueadas()).toEqual(['entrar'])
  })

  it('na nova senha, inclusive depois da troca', async () => {
    await abrirApp(rotas())
    await colar('https://clube.exemplo.org/redefinir-senha/token-de-redefinicao')
    await fireEvent.changeText(await screen.findByLabelText('Nova senha'), 'senha-nova-segredo-2')
    expect(bloqueadas()).toEqual(['nova-senha'])

    await tocar('Trocar a senha')
    await screen.findByText('Senha trocada. As sessões abertas foram encerradas.')
    expect(bloqueadas()).toEqual(['nova-senha'])

    await tocar('Entrar')
    await screen.findByTestId('entrada-botao-entrar')
    expect(bloqueadas()).toEqual(['entrar'])
  })

  it('libera depois de entrar no app', async () => {
    await abrirApp(rotas())
    await fireEvent.changeText(await screen.findByTestId('entrada-identificador'), 'ana')
    await fireEvent.changeText(screen.getByTestId('entrada-senha'), 'senha-da-ana-1')
    expect(bloqueadas()).toEqual(['entrar'])

    await fireEvent.press(screen.getByTestId('entrada-botao-entrar'))
    await screen.findByText(/^Olá/)
    expect(bloqueadas()).toEqual([])
  })
})

describe('captura nas telas de quem está logado', () => {
  const ID = idDoConvite(1)

  function apiDosConvites() {
    guardado.set('cm.token', 'cma_guardado')
    return apiDaAdministracao(['gerenciar_convites'], {
      [CONVITES]: listaDeConvites(convite(1)),
      [GERAR_CONVITE]: conviteGerado(1),
      [rotaDeRegenerar(ID)]: conviteGerado(2),
      [rotaDeRevogar(idDoConvite(2))]: semConteudo,
      [rotaDeRevogar(ID)]: semConteudo,
    })
  }

  async function confirmar(alerta: jest.SpyInstance, botao: string) {
    await fireEvent.press(await screen.findByTestId(botao))
    const botoes = alerta.mock.calls.at(-1)?.[2] as AlertButton[]
    await act(async () => botoes.find((opcao) => opcao.style === 'destructive')?.onPress?.())
  }

  it('não bloqueia em Início, Financeiro e Mais', async () => {
    guardado.set('cm.token', 'cma_guardado')
    await abrirApp(apiDaAdministracao([]))
    await screen.findByText(/^Olá/)
    expect(bloqueadas()).toEqual([])

    for (const aba of ['Financeiro', 'Mais']) {
      await fireEvent.press(screen.getByRole('tab', { name: aba }))
      expect(bloqueadas()).toEqual([])
    }
  })

  it('em "Convites", bloqueia só enquanto o link gerado está na tela', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    await abrirConvites(apiDosConvites())
    await screen.findByTestId(`convite-${ID}`)
    expect(bloqueadas()).toEqual([])

    await fireEvent.press(screen.getByTestId('convites-gerar'))
    await screen.findByText(LINK_DO_CONVITE)
    expect(bloqueadas()).toEqual(['convite-gerado'])

    await confirmar(alerta, `convite-revogar-${ID}`)
    expect(screen.queryByText(LINK_DO_CONVITE)).toBeNull()
    expect(bloqueadas()).toEqual([])
  })

  it('em "Convites", o link regenerado bloqueia, e sair da tela libera', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    await abrirConvites(apiDosConvites())
    await confirmar(alerta, `convite-regenerar-${ID}`)
    await screen.findByText(LINK_DO_CONVITE)
    expect(bloqueadas()).toEqual(['convite-gerado'])

    await act(async () => router.push('/mais' as never))
    expect(bloqueadas()).toEqual([])
  })

  it('em "Convites", uma tela por cima libera, e a volta bloqueia de novo', async () => {
    await abrirConvites(apiDosConvites())
    await fireEvent.press(await screen.findByTestId('convites-gerar'))
    await screen.findByText(LINK_DO_CONVITE)

    await act(async () => router.push('/aparelhos' as never))
    expect(bloqueadas()).toEqual([])

    await act(async () => router.back())
    expect(bloqueadas()).toEqual(['convite-gerado'])
  })
})
