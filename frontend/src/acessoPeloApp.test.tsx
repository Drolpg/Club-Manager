import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from './App'
import { AvisoDePrivacidade } from './componentes'
import { ADMIN, DIRETOR, SEM_GOOGLE, simularApi } from './test/api'

function abrir(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

describe('aviso de privacidade do cadastro (P12 da sessão do aplicativo)', () => {
  it('avisa que o app guarda o modelo, o sistema e o último uso do aparelho', () => {
    render(<AvisoDePrivacidade />)

    expect(
      screen.getByText(
        'Se você usar o aplicativo no celular, guardamos também o modelo e o sistema do aparelho e quando ' +
          'ele foi usado pela última vez, para você ou o administrador poderem encerrar o acesso de um ' +
          'aparelho perdido.',
      ),
    ).toBeInTheDocument()
  })
})

describe('histórico do usuário no painel do admin (Adendo 1 da sessão do aplicativo)', () => {
  const HISTORICO = [
    {
      acao: 'SESSAO_DO_APLICATIVO_ENCERRADA',
      ator: { id: 'u-1', nome: 'Bia Diretora' },
      justificativa: '',
      criado_em: '2026-11-14T10:00:00-03:00',
    },
    {
      acao: 'SESSAO_DO_APLICATIVO_ABERTA',
      ator: { id: 'u-1', nome: 'Bia Diretora' },
      justificativa: '',
      criado_em: '2026-11-13T10:00:00-03:00',
    },
  ]

  it('mostra os rótulos das ações da sessão do aplicativo, e não os códigos', async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: ADMIN },
      ...SEM_GOOGLE,
      'GET /permissoes/usuarios/u-1/': { cargo: null, setores: [], permissoes: [] },
      'GET /permissoes/cargos/': [],
      'GET /permissoes/setores/': [],
      'GET /acesso/usuarios/': [ADMIN, DIRETOR],
      'GET /permissoes/concessoes/': [],
      'GET /acesso/usuarios/u-1/historico/': HISTORICO,
    })

    abrir('/admin/usuarios/u-1')

    expect(await screen.findByText('Entrou no aplicativo')).toBeInTheDocument()
    expect(screen.getByText('Saiu do aplicativo')).toBeInTheDocument()
    expect(screen.queryByText('SESSAO_DO_APLICATIVO_ABERTA')).not.toBeInTheDocument()
    expect(screen.queryByText('SESSAO_DO_APLICATIVO_ENCERRADA')).not.toBeInTheDocument()
  })
})
