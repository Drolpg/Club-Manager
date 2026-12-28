import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { DIRETOR, erro, SEM_GOOGLE, simularApi } from './test/api'

// A página "Aplicativo": a versão atual, como instalar e o arquivo só para quem pode usá-lo (RF-199, RF-200).

const VERSAO = {
  id: 'v-1',
  versao: '1.3.0',
  codigo: 4,
  novidades: 'Avisos novos.\nCorreções.',
  tamanho: 35_123_456,
  publicada_em: '2027-01-10T12:00:00-03:00',
  arquivo_url: '/api/v1/aplicativo/versoes/v-1/arquivo/',
}
const ATUAL = 'GET /aplicativo/versao-atual/'

const rotas = (atual: unknown = { versao: VERSAO, atualizar: false }) => ({
  ...SEM_GOOGLE,
  'GET /acesso/sessao/': { usuario: DIRETOR },
  'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
  [ATUAL]: atual,
})

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/143.0 Mobile'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1'
const COMPUTADOR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36'

const usar = (navegador: string) => vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(navegador)
const baixar = () => screen.queryByRole('link', { name: 'Baixar o aplicativo' })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('página "Aplicativo"', () => {
  it('no Android, mostra a versão, o que mudou e o link do arquivo', async () => {
    usar(ANDROID)
    simularApi(rotas())
    abrir('/aplicativo')

    expect(await screen.findByText('Versão 1.3.0, publicada em 10/01/2027. 35 MB.')).toBeInTheDocument()
    const novidades = screen.getByRole('heading', { name: 'O que mudou' }).closest('section')!
    expect(novidades).toHaveTextContent('Avisos novos. Correções.')
    expect(baixar()).toHaveAttribute('href', VERSAO.arquivo_url)
    expect(baixar()).toHaveAttribute('download')
  })

  it.each([ANDROID, IPHONE, COMPUTADOR])('ensina a instalar, em todos os passos (%s)', async (navegador) => {
    usar(navegador)
    simularApi(rotas())
    abrir('/aplicativo')

    const passos = (await screen.findByRole('heading', { name: 'Como instalar' })).closest('section')!
    expect(within(passos).getAllByRole('listitem')).toHaveLength(6)
    expect(passos).toHaveTextContent('Permitir desta fonte')
    const problemas = screen.getByRole('heading', { name: 'Se o Android não instalar' }).closest('section')!
    expect(within(problemas).getAllByRole('listitem')).toHaveLength(3)
    expect(problemas).toHaveTextContent('Desinstale o aplicativo do clube')
  })

  it.each([
    [IPHONE, 'O aplicativo existe só para Android. No iPhone, use este site pelo navegador.'],
    [COMPUTADOR, 'Para instalar, abra esta página no navegador do celular Android.'],
  ])('fora do Android, explica em vez de oferecer o arquivo (%s)', async (navegador, texto) => {
    usar(navegador)
    simularApi(rotas())
    abrir('/aplicativo')

    expect(await screen.findByText(texto)).toBeInTheDocument()
    expect(baixar()).not.toBeInTheDocument()

    // O "modo computador" do celular se apresenta como computador.
    await userEvent.click(screen.getByRole('button', { name: 'Estou em um celular Android' }))
    expect(baixar()).toHaveAttribute('href', VERSAO.arquivo_url)
    expect(screen.queryByText(texto)).not.toBeInTheDocument()
  })

  it('sem versão publicada, diz isso e não ensina a instalar', async () => {
    usar(ANDROID)
    simularApi(rotas({ versao: null, atualizar: false }))
    abrir('/aplicativo')

    expect(await screen.findByText('Ainda não há aplicativo para baixar por aqui.')).toBeInTheDocument()
    expect(baixar()).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Como instalar' })).not.toBeInTheDocument()
  })

  it('se a consulta falha, oferece tentar de novo', async () => {
    usar(ANDROID)
    let vez = 0
    simularApi(
      rotas(() =>
        vez++ ? { versao: VERSAO, atualizar: false } : erro(500, 'INTERNAL_ERROR', 'Erro interno.'),
      ),
    )
    abrir('/aplicativo')

    await userEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText(/^Versão 1\.3\.0/)).toBeInTheDocument()
  })

  it('o texto das novidades não vira link nem marcação', async () => {
    usar(ANDROID)
    const novidades = '<b>Veja</b> https://outro.exemplo/app.apk'
    simularApi(rotas({ versao: { ...VERSAO, novidades }, atualizar: false }))
    abrir('/aplicativo')

    expect(await screen.findByText(novidades)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /outro\.exemplo/ })).not.toBeInTheDocument()
  })

  it('está no menu de quem entrou, e sem sessão leva à entrada', async () => {
    simularApi(rotas())
    const { unmount } = abrir('/aplicativo')
    expect(await screen.findByRole('link', { name: 'Aplicativo' })).toHaveAttribute('href', '/aplicativo')
    // A tela que publica é só do administrador.
    expect(screen.queryByRole('link', { name: 'Versões do aplicativo' })).not.toBeInTheDocument()
    unmount()

    simularApi({ ...rotas(), 'GET /acesso/sessao/': { usuario: null } })
    abrir('/aplicativo')
    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeInTheDocument()
  })

  it('"Meu perfil" leva à página', async () => {
    simularApi({
      ...rotas(),
      'GET /relatorios/perfil/': {
        dados: {
          id: 'u-1',
          nome: 'Bia Diretora',
          nome_de_usuario: 'bia',
          email: 'bia@exemplo.com',
          telefone: '',
          ativo: true,
          admin: false,
          cadastrado_em: '2026-11-20T10:00:00-03:00',
          cargo: '',
          setores: [],
        },
        cobrancas: { itens: [], tem_mais: false },
        eventos: { itens: [], tem_mais: false },
        notificacoes: { nao_lidas: 0 },
      },
      'GET /acesso/sessoes-do-aplicativo/': [],
    })
    abrir('/perfil')

    expect(await screen.findByRole('link', { name: 'Baixar o aplicativo' })).toHaveAttribute(
      'href',
      '/aplicativo',
    )
  })
})
