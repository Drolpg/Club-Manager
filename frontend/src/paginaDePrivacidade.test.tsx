import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { AvisoDePrivacidade } from './componentes'
import { abrir } from './test/abrir'
import { DIRETOR, erro, SEM_GOOGLE, simularApi } from './test/api'

const SEM_SESSAO = { ...SEM_GOOGLE, 'GET /acesso/sessao/': { usuario: null } }
const COM_SESSAO = {
  ...SEM_GOOGLE,
  'GET /acesso/sessao/': { usuario: DIRETOR },
  'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
}
const DO_CLUBE = { 'GET /marca/': { ...MARCA_PADRAO_NEUTRA, nome_do_clube: 'Clube do Bairro' } }

beforeEach(() => {
  document.title = 'Club Manager'
})
afterEach(() => vi.unstubAllGlobals())

describe('página pública de privacidade', () => {
  it.each([
    ['sem sessão', SEM_SESSAO],
    ['com sessão', COM_SESSAO],
    ['sem resposta sobre a sessão', { ...SEM_GOOGLE, 'GET /acesso/sessao/': erro(503, 'INTERNAL_ERROR') }],
  ])('%s, mostra o mesmo aviso do cadastro, com o nome do clube', async (_caso, rotas) => {
    simularApi({ ...rotas, ...DO_CLUBE })
    abrir('/privacidade')

    expect(await screen.findByRole('heading', { level: 1, name: 'Privacidade' })).toBeInTheDocument()
    expect(await screen.findByText('Clube do Bairro')).toBeInTheDocument()
    const aviso = screen.getByRole('heading', { name: 'Seus dados no Club Manager' }).closest('section')!
    const { container } = render(<AvisoDePrivacidade />)
    expect(aviso.outerHTML).toBe(container.innerHTML)
  })

  it('abaixo do aviso, diz o que vem do Google e para que serve', async () => {
    simularApi(SEM_SESSAO)
    abrir('/privacidade')

    const linha = await screen.findByText(/^Se você usar a entrada com o Google/)
    expect(linha).toHaveTextContent(
      'Se você usar a entrada com o Google, o sistema recebe dele o e-mail, o nome e o identificador da sua ' +
        'conta Google. No cadastro, o e-mail passa a ser o da sua conta no sistema, e o nome só preenche o ' +
        'formulário. O identificador fica guardado para reconhecer você ao entrar. Se a foto vier junto, ela ' +
        'não é usada nem guardada. O sistema não acessa mais nada da sua conta Google.',
    )
    const aviso = screen.getByRole('heading', { name: 'Seus dados no Club Manager' })
    expect(aviso.compareDocumentPosition(linha) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('a aba leva o título da página e o nome do clube, e volta ao do clube na saída', async () => {
    simularApi({ ...SEM_SESSAO, ...DO_CLUBE })
    abrir('/privacidade')
    await waitFor(() => expect(document.title).toBe('Privacidade · Clube do Bairro'))

    await userEvent.click(screen.getByRole('link', { name: 'Voltar' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeInTheDocument()
    expect(document.title).toBe('Clube do Bairro')
  })
})

describe('caminhos até a página de privacidade', () => {
  it('a tela de entrar leva a ela', async () => {
    simularApi(SEM_SESSAO)
    abrir('/entrar')
    await userEvent.click(await screen.findByRole('link', { name: 'Privacidade' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Privacidade' })).toBeInTheDocument()
  })

  it('no cadastro, abre em outra aba, para não perder o que foi digitado', async () => {
    simularApi({ ...SEM_SESSAO, 'POST /acesso/convites/consultar/': [204, null] })
    abrir('/convite/abc')
    const link = await screen.findByRole('link', { name: 'Privacidade (abre em outra aba)' })
    expect(link).toHaveAttribute('href', '/privacidade')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('quem está logado chega por Preferências, e não pelo menu', async () => {
    simularApi({
      ...COM_SESSAO,
      'GET /notificacoes/preferencias/': { aviso_na_tela: true, email_informativos: true, push: false },
    })
    const { container } = abrir('/preferencias')
    const link = await screen.findByRole('link', { name: 'Privacidade' })
    expect(link).toHaveAttribute('href', '/privacidade')
    const menu = container.querySelector<HTMLElement>('#menu-lateral')!
    expect(within(menu).queryByRole('link', { name: 'Privacidade' })).not.toBeInTheDocument()
  })
})
