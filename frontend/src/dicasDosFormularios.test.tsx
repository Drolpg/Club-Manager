import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { SEM_GOOGLE, erro, simularApi } from './test/api'
import { COMO_ADMIN, REFERENCIAS_DE_GASTOS, VAZIA, detalheDaSaida, evento } from './test/dados'

const SEM_SESSAO = { 'GET /acesso/sessao/': { usuario: null }, ...SEM_GOOGLE }
const SENHA = /^Use pelo menos 10 caracteres/
const NOME_DE_USUARIO = 'De 3 a 30 caracteres: letras sem acento, números, ponto, hífen ou sublinhado.'

afterEach(() => vi.unstubAllGlobals())

describe('dicas antes do erro', () => {
  it('o cadastro diz como são a senha, o nome de usuário e o telefone', async () => {
    simularApi({ ...SEM_SESSAO, 'POST /acesso/convites/consultar/': [204, null] })
    abrir('/convite/abc')
    expect(await screen.findByLabelText('Nome de usuário')).toHaveAccessibleDescription(NOME_DE_USUARIO)
    expect(screen.getByLabelText('Senha')).toHaveAccessibleDescription(SENHA)
    expect(screen.getByLabelText('Telefone')).toHaveAccessibleDescription('Opcional. Com DDD, de 8 a 15 dígitos.')
  })

  it('a nova senha diz o mínimo, e o erro da API soma à dica', async () => {
    simularApi({
      ...SEM_SESSAO,
      'POST /acesso/senhas/redefinir/': erro(400, 'VALIDATION_ERROR', 'x', { senha: ['Senha comum.'] }),
    })
    abrir('/redefinir-senha/id.token')
    const campo = await screen.findByLabelText('Nova senha')
    expect(campo).toHaveAccessibleDescription(SENHA)
    await userEvent.type(campo, 'senha')
    await userEvent.click(screen.getByRole('button', { name: 'Trocar a senha' }))
    await screen.findByText('Senha comum.')
    expect(campo).toHaveAccessibleDescription(/Use pelo menos 10 caracteres.*Senha comum\./)
  })

  it('a tela de entrar não repete a regra da senha', async () => {
    simularApi(SEM_SESSAO)
    abrir('/entrar')
    expect(await screen.findByLabelText('Senha')).not.toHaveAccessibleDescription()
  })

  it('os campos de valor sugerem a vírgula', async () => {
    simularApi({ ...COMO_ADMIN, 'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS })
    abrir('/gastos/novo')
    expect(await screen.findByLabelText('Valor do item 1 (R$)')).toHaveAttribute('placeholder', '0,00')
  })

  it.each([
    ['enviar_recurso', 'Enviar recurso', 'Valor enviado (R$)'],
    ['prestar_contas', 'Prestar contas', 'Total gasto (R$)'],
    ['devolver_sobra', 'Devolver sobra', 'Valor devolvido (R$)'],
  ])('na saída, %s sugere a vírgula', async (acao, botao, rotulo) => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/saidas/s1/': detalheDaSaida('s1', { acoes: [acao] }),
      'GET /financeiro/saidas/s1/historico/': [],
    })
    abrir('/saidas/s1')
    await userEvent.click(await screen.findByRole('button', { name: botao }))
    expect(screen.getByLabelText(rotulo)).toHaveAttribute('placeholder', '0,00')
  })

  it('a cobrança nova sugere a vírgula nos dois formulários', async () => {
    simularApi({ ...COMO_ADMIN, 'GET /financeiro/cobrancas/?limite=20': VAZIA })
    abrir('/cobrancas')
    const campos = await screen.findAllByLabelText('Valor (R$)')
    expect(campos).toHaveLength(2)
    for (const campo of campos) expect(campo).toHaveAttribute('placeholder', '0,00')
  })

  it('confirmar a realização diz quando o motivo é preciso', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /eventos/ev-1/': evento({ situacao: 'PUBLICADO', acoes: ['confirmar_realizacao'] }),
      'GET /eventos/ev-1/historico/': [],
    })
    abrir('/eventos/ev-1')
    expect(await screen.findByLabelText('Motivo da data diferente')).toHaveAccessibleDescription(
      'Só é preciso se o evento aconteceu em outra data.',
    )
  })

  it('propor evento diz o que o custo traz', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /eventos/referencias/': {
        categorias: [],
        aprovadores_eventos: [],
        precisa_indicar_aprovador: false,
        aprovadores_elegiveis: [],
      },
    })
    abrir('/eventos/novo')
    expect(await screen.findByLabelText('Envolve custo')).toHaveAccessibleDescription(
      'O evento só é publicado depois que o orçamento, pedido na tela do evento, também for aprovado.',
    )
  })
})
