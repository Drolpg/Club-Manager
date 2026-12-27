import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { SEM_GOOGLE, simularApi } from './test/api'
import { COMO_ADMIN } from './test/dados'

// RF-004, RF-143 e RF-156: o telefone pode ficar vazio, e quem já informou pode apagar.

const DICA = 'Opcional. Com DDD, de 8 a 15 dígitos.'

const perfil = (telefone: string) => ({
  dados: {
    id: 'u-2',
    nome: 'Caio Diretor',
    nome_de_usuario: 'caio',
    email: 'caio@exemplo.com',
    telefone,
    ativo: true,
    admin: false,
    cadastrado_em: '2026-11-01T10:00:00-03:00',
    cargo: null,
    setores: [],
  },
  cobrancas: { itens: [], tem_mais: false },
  eventos: { itens: [], tem_mais: false },
})

// A caixa só vem no próprio perfil.
const perfilProprio = (telefone: string) => ({ ...perfil(telefone), notificacoes: { nao_lidas: 0 } })

afterEach(() => vi.unstubAllGlobals())

describe('telefone opcional', () => {
  it('o cadastro segue sem telefone', async () => {
    const chamadas = simularApi({
      'GET /acesso/sessao/': { usuario: null },
      ...SEM_GOOGLE,
      'POST /acesso/convites/consultar/': [204, null],
      'POST /acesso/cadastros/': [201, { situacao: 'AGUARDANDO_VERIFICACAO' }],
    })
    const user = userEvent.setup()
    abrir('/convite/token-do-link')
    await user.type(await screen.findByLabelText('Nome'), 'Caio Convidado')
    await user.type(screen.getByLabelText('Nome de usuário'), 'caio')
    await user.type(screen.getByLabelText('E-mail'), 'caio@exemplo.com')
    await user.type(screen.getByLabelText('Senha'), 'uma-senha-comprida')
    expect(screen.getByLabelText('Telefone')).not.toBeRequired()

    await user.click(screen.getByRole('button', { name: 'Cadastrar' }))

    expect(await screen.findByText(/enviamos um link para caio@exemplo.com/i)).toBeInTheDocument()
    expect(chamadas.at(-1)!.corpo).toMatchObject({ telefone: '' })
  })

  it('o perfil sem número diz "Não informado" e que o campo é opcional', async () => {
    simularApi({ ...COMO_ADMIN, 'GET /relatorios/perfil/': perfilProprio('') })

    abrir('/perfil')

    const formulario = within(await screen.findByRole('form', { name: 'Telefone' }))
    expect(formulario.getByLabelText('Telefone')).toHaveValue('')
    expect(formulario.getByLabelText('Telefone')).toHaveAccessibleDescription(DICA)
    expect(screen.getByText('Telefone: Não informado')).toBeInTheDocument()
  })

  it('quem apaga o número passa a ver "Não informado"', async () => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      'GET /relatorios/perfil/': perfilProprio('11988887777'),
      'POST /acesso/telefone/': { telefone: '' },
    })
    const user = userEvent.setup()
    abrir('/perfil')
    const campo = await screen.findByLabelText('Telefone', { selector: 'input' })
    expect(screen.queryByText(/Não informado/)).not.toBeInTheDocument()

    await user.clear(campo)
    await user.click(screen.getByRole('button', { name: 'Salvar telefone' }))

    expect(await screen.findByText('Telefone atualizado.')).toBeInTheDocument()
    expect(screen.getByText('Telefone: Não informado')).toBeInTheDocument()
    expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toEqual({ telefone: '' })
  })

  it('o administrador vê "Não informado" no perfil de quem não tem número', async () => {
    simularApi({ ...COMO_ADMIN, 'GET /relatorios/perfil/u-2/': perfil('') })

    abrir('/admin/usuarios/u-2/perfil')

    expect(await screen.findByText('Caio Diretor')).toBeInTheDocument()
    expect(screen.getByText('Telefone: Não informado')).toBeInTheDocument()
  })
})
