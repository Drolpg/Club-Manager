import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { diaEHora } from './formatos'
import { rotuloDaAcao } from './mensagens'
import { abrir } from './test/abrir'
import { ADMIN, DIRETOR, erro, simularApi } from './test/api'
import { COMO_ADMIN } from './test/dados'

// RF-206 e RF-207: o admin resolve o cadastro de quem não verificou o e-mail.

const ATE = '2026-12-31T19:30:00-03:00'
const PENDENTE = {
  ...DIRETOR,
  situacao: 'AGUARDANDO_VERIFICACAO',
  acoes: ['reenviar_verificacao', 'excluir_cadastro'],
  verificar_ate: ATE,
}
const REENVIAR = 'POST /acesso/usuarios/u-1/reenviar-verificacao/'
const EXCLUIR = 'POST /acesso/usuarios/u-1/excluir-cadastro/'

function comUsuarios(pendente: object, extras: Record<string, unknown> = {}) {
  return simularApi({ ...COMO_ADMIN, 'GET /acesso/usuarios/': [ADMIN, pendente], ...extras })
}

const feitos = (chamadas: { metodo: string; caminho: string }[], rota: string) =>
  chamadas.filter(({ metodo, caminho }) => `${metodo} ${caminho}` === rota).length

async function linha() {
  const nome = await screen.findByRole('link', { name: DIRETOR.nome })
  return within(nome.closest('tr') as HTMLElement)
}

beforeEach(() => vi.clearAllMocks())
afterEach(() => vi.unstubAllGlobals())

describe('cadastro que aguarda verificação', () => {
  it('mostra o prazo e só os botões que a API manda', async () => {
    comUsuarios(PENDENTE)
    abrir('/admin/usuarios')
    const dela = await linha()
    expect(dela.getByText('Aguardando verificação')).toBeInTheDocument()
    expect(dela.getByText(`Verificar até ${diaEHora(ATE)}`)).toBeInTheDocument()
    expect(dela.getAllByRole('button').map((botao) => botao.textContent)).toEqual([
      'Reenviar o link',
      'Excluir cadastro',
    ])
  })

  it('vencido o prazo, só resta excluir', async () => {
    comUsuarios({ ...PENDENTE, acoes: ['excluir_cadastro'] })
    abrir('/admin/usuarios')
    const dela = await linha()
    expect(dela.getByText('O prazo para verificar acabou.')).toBeInTheDocument()
    expect(dela.queryByRole('button', { name: /Reenviar/ })).toBeNull()
    expect(dela.getByRole('button', { name: `Excluir o cadastro de ${DIRETOR.nome}` })).toBeInTheDocument()
  })

  it('quem está ativo não mostra prazo nem estes botões', async () => {
    comUsuarios({ ...DIRETOR, acoes: ['desativar'], verificar_ate: null })
    abrir('/admin/usuarios')
    const dela = await linha()
    expect(dela.queryByText(/Verificar até|prazo/)).toBeNull()
    expect(dela.queryByRole('button', { name: /link|cadastro/ })).toBeNull()
  })

  it('reenviar confirma antes, e diz que o envio foi pedido, não que chegou', async () => {
    const chamadas = comUsuarios(PENDENTE, { [REENVIAR]: [202, null] })
    abrir('/admin/usuarios')
    await userEvent.click((await linha()).getByRole('button', { name: /^Reenviar o link/ }))
    const dialogo = within(screen.getByRole('dialog'))
    expect(dialogo.getByText(new RegExp(`${DIRETOR.email}.*${diaEHora(ATE)}`))).toBeInTheDocument()
    expect(feitos(chamadas, REENVIAR)).toBe(0)

    await userEvent.click(dialogo.getByRole('button', { name: 'Reenviar o link' }))
    expect(await screen.findByText(/^Pedimos o envio de outro link/)).toHaveAttribute('role', 'status')
    expect(feitos(chamadas, REENVIAR)).toBe(1)
  })

  it('excluir diz o efeito, tira da lista e manda gerar outro convite', async () => {
    let usuarios = [ADMIN, PENDENTE]
    const chamadas = comUsuarios(PENDENTE, {
      'GET /acesso/usuarios/': () => usuarios,
      [EXCLUIR]: () => {
        usuarios = [ADMIN]
        return [204, null]
      },
    })
    abrir('/admin/usuarios')
    await userEvent.click((await linha()).getByRole('button', { name: /^Excluir o cadastro/ }))
    const dialogo = within(screen.getByRole('dialog'))
    expect(dialogo.getByText(/não dá para desfazer/)).toHaveTextContent(DIRETOR.nome)
    await userEvent.click(dialogo.getByRole('button', { name: 'Excluir cadastro' }))
    expect(
      await screen.findByText(
        'Cadastro excluído. O nome de usuário e o e-mail ficaram livres. Gere outro convite.',
      ),
    ).toBeInTheDocument()
    expect(feitos(chamadas, EXCLUIR)).toBe(1)
    expect(screen.queryByRole('link', { name: DIRETOR.nome })).toBeNull()
  })

  it('cancelar não envia nada', async () => {
    const chamadas = comUsuarios(PENDENTE)
    abrir('/admin/usuarios')
    await userEvent.click((await linha()).getByRole('button', { name: /^Excluir o cadastro/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(feitos(chamadas, EXCLUIR)).toBe(0)
  })

  it.each([
    [422, 'USUARIO_NAO_AGUARDA_VERIFICACAO', 'Este usuário já verificou o e-mail.', undefined],
    [429, 'MUITAS_TENTATIVAS', 'x', 'Muitos envios na última hora. Espere para pedir de novo.'],
  ])('a recusa %s %s aparece, e a lista é pedida de novo', async (status, codigo, mensagem, mostrado) => {
    const chamadas = comUsuarios(PENDENTE, { [REENVIAR]: erro(status, codigo, mensagem) })
    abrir('/admin/usuarios')
    await userEvent.click((await linha()).getByRole('button', { name: /^Reenviar o link/ }))
    const listas = feitos(chamadas, 'GET /acesso/usuarios/')
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reenviar o link' }))
    expect(await screen.findByText(mostrado ?? mensagem)).toBeInTheDocument()
    expect(feitos(chamadas, 'GET /acesso/usuarios/')).toBe(listas + 1)
  })

  it.each([
    ['reenviar', /^Reenviar o link/, 'Reenviar o link', REENVIAR],
    ['excluir', /^Excluir o cadastro/, 'Excluir cadastro', EXCLUIR],
  ])('ao %s, se o cadastro já saiu, diz que ele não existe mais', async (_, botao, confirma, rota) => {
    let usuarios = [ADMIN, PENDENTE]
    comUsuarios(PENDENTE, {
      'GET /acesso/usuarios/': () => usuarios,
      [rota]: () => {
        usuarios = [ADMIN]
        return erro(404, 'NOT_FOUND', 'Usuário não encontrado.')
      },
    })
    abrir('/admin/usuarios')
    await userEvent.click((await linha()).getByRole('button', { name: botao }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: confirma }))
    expect(await screen.findByText(/^Este cadastro não existe mais/)).toBeInTheDocument()
    expect(screen.queryByText(/Não encontrado/)).toBeNull()
    await waitFor(() => expect(screen.queryByRole('link', { name: DIRETOR.nome })).toBeNull())
  })

  it('o histórico dá nome às duas ações', () => {
    expect(rotuloDaAcao('VERIFICACAO_REENVIADA')).toBe('Link de verificação reenviado')
    expect(rotuloDaAcao('CADASTRO_DESCARTADO')).toBe('Cadastro sem verificação excluído')
  })
})
