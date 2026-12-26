import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { AvisoDePrivacidade } from './componentes'
import { DIRETOR, SEM_GOOGLE, simularApi } from './test/api'

afterEach(() => {
  vi.unstubAllGlobals()
  document.cookie = 'csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
})

function abrir(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

describe('preferências de alerta no site, com a chave do push que só o app mostra', () => {
  it('salvar no site envia só as duas chaves do site e não mexe no push', async () => {
    document.cookie = 'csrftoken=token-do-cookie'
    const chamadas = simularApi({
      'GET /acesso/sessao/': { usuario: DIRETOR },
      ...SEM_GOOGLE,
      'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
      'GET /notificacoes/preferencias/': { aviso_na_tela: true, email_informativos: true, push: false },
      'PUT /notificacoes/preferencias/': { aviso_na_tela: false, email_informativos: true, push: false },
    })
    abrir('/preferencias')

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Aviso na tela' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Preferências salvas.')).toBeInTheDocument()
    const envio = chamadas.find((c) => c.metodo === 'PUT')!
    expect(envio.corpo).toEqual({ aviso_na_tela: false, email_informativos: true })
  })
})

describe('aviso de privacidade do cadastro (push no celular)', () => {
  it('avisa que o endereço de entrega do celular fica guardado e que o Google entrega os avisos', () => {
    render(<AvisoDePrivacidade />)

    expect(
      screen.getByText(
        'Se você permitir as notificações do aplicativo, guardamos o endereço de entrega do seu celular ' +
          'enquanto você estiver conectado nele. Os avisos passam pelo serviço de notificações do Google, só ' +
          'com um título e um texto curtos, sem valores nem nomes.',
      ),
    ).toBeInTheDocument()
  })
})
