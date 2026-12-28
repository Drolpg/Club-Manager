import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { hoje } from './formatos'
import { rotuloDaAcao } from './mensagens'
import { abrir } from './test/abrir'
import { ADMIN, DIRETOR, erro, simularApi } from './test/api'
import { COMO_ADMIN } from './test/dados'
import { segurar } from './test/segurar'

// RF-180: o administrador anonimiza uma conta desativada. Não tem volta: a tela diz isso antes e envia uma vez só.

const LISTA = 'GET /acesso/usuarios/'
const ANONIMIZAR = 'POST /acesso/usuarios/u-1/anonimizar/'
const BIA = { ...DIRETOR, situacao: 'INATIVO', anonimizado: false, acoes: ['reativar', 'corrigir_nome', 'anonimizar'] }
const REMOVIDA = {
  ...BIA,
  nome: 'Diretor removido 19a8a9876510',
  nome_de_usuario: 'removido:19a8a9876510',
  anonimizado: true,
  acoes: [],
}

afterEach(() => vi.unstubAllGlobals())

async function abrirUsuarios(rotas: Record<string, unknown> = {}, lista: unknown = [ADMIN, BIA]) {
  const chamadas = simularApi({ ...COMO_ADMIN, [LISTA]: lista, ...rotas })
  abrir('/admin/usuarios')
  await screen.findByRole('link', { name: 'Ana Admin' })
  return chamadas
}

async function abrirDialogo() {
  await userEvent.click(screen.getByRole('button', { name: 'Anonimizar a conta de Bia Diretora' }))
  return within(screen.getByRole('dialog', { name: 'Anonimizar conta' }))
}

type Dialogo = Awaited<ReturnType<typeof abrirDialogo>>

const botao = (dialogo: Dialogo) => dialogo.getByRole('button', { name: 'Anonimizar para sempre' })

async function preencher(dialogo: Dialogo, { usuario = 'bia', enviar = true } = {}) {
  await userEvent.type(dialogo.getByLabelText('Data do pedido'), '2026-03-09')
  await userEvent.type(dialogo.getByLabelText('Nome de usuário da conta'), usuario)
  await userEvent.type(dialogo.getByLabelText('A sua senha'), 'minha-senha')
  if (enviar) await userEvent.click(botao(dialogo))
}

const envios = (chamadas: { metodo: string }[]) => chamadas.filter((c) => c.metodo === 'POST')

describe('o que aparece em Usuários', () => {
  it('o botão só aparece quando a API oferece a ação', async () => {
    await abrirUsuarios({}, [ADMIN, { ...BIA, acoes: ['reativar'] }])
    expect(screen.queryByRole('button', { name: /^Anonimizar/ })).not.toBeInTheDocument()
  })

  it('a conta anonimizada mostra o marcador e a situação, sem nenhuma ação', async () => {
    await abrirUsuarios({}, [ADMIN, REMOVIDA])
    const linha = screen.getByRole('link', { name: REMOVIDA.nome }).closest('tr') as HTMLElement
    expect(within(linha).getByText('Anonimizada')).toBeInTheDocument()
    expect(within(linha).queryByText('Inativo')).not.toBeInTheDocument()
    expect(within(linha).queryByRole('button')).not.toBeInTheDocument()
  })

  it('a página dela também não oferece ação', async () => {
    simularApi({
      ...COMO_ADMIN,
      [LISTA]: [ADMIN, REMOVIDA],
      'GET /permissoes/usuarios/u-1/': { cargo: null, setores: [], permissoes: [] },
      'GET /permissoes/cargos/': [],
      'GET /permissoes/setores/': [],
      'GET /permissoes/concessoes/': [],
      'GET /acesso/usuarios/u-1/historico/': [
        { acao: 'CONTA_ANONIMIZADA', ator: { id: 'u-0', nome: 'Ana Admin' }, justificativa: '', criado_em: '2026-03-10T10:00:00-03:00' },
      ],
    })
    abrir('/admin/usuarios/u-1')
    await screen.findByRole('heading', { level: 1, name: REMOVIDA.nome })
    expect(screen.getByText('Anonimizada')).toBeInTheDocument()
    expect(screen.getByText('Conta anonimizada')).toBeInTheDocument()
    expect(screen.getByText('Uma conta anonimizada não pode ser classificada.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^(Conceder|Revogar|Ver aparelhos)/ })).not.toBeInTheDocument()
  })
})

describe('o diálogo', () => {
  it('diz o que sai, o que fica e que não tem volta, antes dos campos', async () => {
    await abrirUsuarios()
    const dialogo = await abrirDialogo()
    expect(dialogo.getByText('Não tem volta.').parentElement).toHaveTextContent('Os dados de Bia Diretora')
    const sai = dialogo.getByRole('list', { name: 'O que sai' })
    for (const texto of [/nome de usuário/, /Telefone/, /Google/, /aparelhos/, /avisos/, /Relatórios/]) {
      expect(sai).toHaveTextContent(texto)
    }
    const fica = dialogo.getByRole('list', { name: 'O que fica' })
    for (const texto of [/Cobranças/, /textos que alguém escreveu/, /Comprovantes/, /Pix/, /cópias de segurança/, /e-mails/]) {
      expect(fica).toHaveTextContent(texto)
    }
    expect(dialogo.getByText(/ainda podem indicar quem é/)).toBeInTheDocument()
  })

  it('envia os três dados, mostra o marcador e atualiza a lista', async () => {
    let conta: unknown = BIA
    const chamadas = await abrirUsuarios({
      [LISTA]: () => [ADMIN, conta],
      [ANONIMIZAR]: () => {
        conta = REMOVIDA
        return REMOVIDA
      },
    })
    const dialogo = await abrirDialogo()
    expect(dialogo.getByLabelText('Data do pedido')).toHaveAttribute('max', hoje())
    await preencher(dialogo)

    expect(await dialogo.findByText(/Conta anonimizada/)).toHaveTextContent(REMOVIDA.nome)
    expect(dialogo.getByText(/cópia de segurança/)).toBeInTheDocument()
    expect(envios(chamadas)).toEqual([
      expect.objectContaining({
        caminho: '/acesso/usuarios/u-1/anonimizar/',
        corpo: { pedido_em: '2026-03-09', nome_de_usuario: 'bia', senha: 'minha-senha' },
      }),
    ])
    await userEvent.click(dialogo.getByRole('button', { name: 'Concluir' }))
    expect(await screen.findByRole('link', { name: REMOVIDA.nome })).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent('Bia Diretora')
    // O botão que abriu o diálogo sumiu: o foco fica na conta, e não no começo da página.
    expect(screen.getByRole('link', { name: REMOVIDA.nome })).toHaveFocus()
  })

  it('o nome de usuário diferente não é enviado', async () => {
    const chamadas = await abrirUsuarios()
    const dialogo = await abrirDialogo()
    await preencher(dialogo, { usuario: 'Bia' })
    const campo = dialogo.getByLabelText('Nome de usuário da conta')
    expect(campo).toHaveAccessibleDescription(/Digite exatamente bia/)
    expect(campo).toHaveFocus()
    expect(envios(chamadas)).toHaveLength(0)
  })
})

describe('as recusas', () => {
  it.each([
    ['uma só', { cobrancas: 1, saidas: 0 }, 'tem 1 cobrança em andamento.'],
    ['duas', { cobrancas: 2, saidas: 1 }, 'tem 2 cobranças em andamento e 1 saída em andamento.'],
    ['pedido de gasto', { solicitacoes: 2 }, 'tem 2 solicitações de gasto sem decisão final.'],
    ['evento', { eventos: 1 }, 'tem 1 evento proposto sem decisão final.'],
  ])('pendências, %s: diz quais e quantas', async (_caso, detalhes, texto) => {
    await abrirUsuarios({ [ANONIMIZAR]: erro(409, 'CONTA_COM_PENDENCIAS', 'mensagem da API', detalhes) })
    const dialogo = await abrirDialogo()
    await preencher(dialogo)
    const alerta = await dialogo.findByRole('alert')
    expect(alerta).toHaveTextContent(texto)
    expect(alerta).toHaveTextContent('Nada mudou')
    expect(botao(dialogo)).toBeEnabled()
  })

  it('pendência que o site ainda não conhece usa o texto da API', async () => {
    await abrirUsuarios({ [ANONIMIZAR]: erro(409, 'CONTA_COM_PENDENCIAS', 'Falta algo novo.', { outra: 3 }) })
    const dialogo = await abrirDialogo()
    await preencher(dialogo)
    expect(await dialogo.findByRole('alert')).toHaveTextContent('Falta algo novo.')
  })

  it.each([
    ['A sua senha', { senha: ['A senha não confere.'] }, 'A senha não confere.'],
    ['Nome de usuário da conta', { nome_de_usuario: ['Não é o da conta.'] }, 'Não é o da conta.'],
    ['Data do pedido', { pedido_em: ['Não pode ser depois de hoje.'] }, 'Não pode ser depois de hoje.'],
  ])('no campo "%s": a recusa e o foco vão para ele', async (rotulo, detalhes, texto) => {
    await abrirUsuarios({ [ANONIMIZAR]: erro(400, 'VALIDATION_ERROR', 'x', detalhes) })
    const dialogo = await abrirDialogo()
    await preencher(dialogo)
    expect(await dialogo.findByText(texto)).toBeInTheDocument()
    const campo = dialogo.getByLabelText(rotulo)
    expect(campo).toHaveAccessibleDescription(expect.stringContaining(texto))
    await waitFor(() => expect(campo).toHaveFocus())
    expect(dialogo.queryByRole('alert', { name: /Confira/ })).not.toBeInTheDocument()
  })

  it.each([
    ['tentativas demais', erro(429, 'MUITAS_TENTATIVAS'), /Espere alguns minutos/],
    ['conta reativada', erro(409, 'USUARIO_NAO_ESTA_INATIVO'), /Só uma conta desativada pode ser anonimizada/],
    ['própria conta', erro(409, 'NAO_PODE_ALTERAR_A_SI_MESMO'), /por outro admin/],
    ['sem permissão', erro(403, 'PERMISSION_DENIED'), /não tem permissão/],
    ['API fora', erro(503, 'INDISPONIVEL'), /indisponível no momento/],
  ])('%s: diz o motivo e mantém o preenchido', async (_caso, resposta, texto) => {
    await abrirUsuarios({ [ANONIMIZAR]: resposta })
    const dialogo = await abrirDialogo()
    await preencher(dialogo)
    expect(await dialogo.findByRole('alert')).toHaveTextContent(texto)
    expect(dialogo.getByLabelText('Nome de usuário da conta')).toHaveValue('bia')
  })

  it('já anonimizada por outra pessoa: diz isso, atualiza a lista e não oferece enviar de novo', async () => {
    let conta: unknown = BIA
    await abrirUsuarios({
      [LISTA]: () => [ADMIN, conta],
      [ANONIMIZAR]: () => {
        conta = REMOVIDA
        return erro(409, 'CONTA_ANONIMIZADA')
      },
    })
    const dialogo = await abrirDialogo()
    await preencher(dialogo)
    expect(await dialogo.findByText(/já estava anonimizada/)).toBeInTheDocument()
    expect(dialogo.queryByRole('button', { name: 'Anonimizar para sempre' })).not.toBeInTheDocument()
    expect(await screen.findByText(REMOVIDA.nome)).toBeInTheDocument()
  })
})

describe('uma vez só, teclado e leitor de tela', () => {
  it('durante o envio, não fecha nem envia de novo', async () => {
    const chamadas = await abrirUsuarios({ [ANONIMIZAR]: REMOVIDA })
    const { soltar } = segurar(ANONIMIZAR)
    const dialogo = await abrirDialogo()
    await preencher(dialogo, { enviar: false })
    await userEvent.dblClick(botao(dialogo))
    await waitFor(() => expect(botao(dialogo)).toBeDisabled())
    await userEvent.type(dialogo.getByLabelText('A sua senha'), '{Enter}')
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(dialogo.getByRole('button', { name: 'Cancelar' })).toBeDisabled()
    soltar()
    await dialogo.findByText(/Conta anonimizada/)
    expect(envios(chamadas)).toHaveLength(1)
  })

  it('o foco vai ao resultado, e o Esc fecha', async () => {
    await abrirUsuarios({ [ANONIMIZAR]: REMOVIDA })
    const dialogo = await abrirDialogo()
    await preencher(dialogo, { enviar: false })
    await userEvent.type(dialogo.getByLabelText('A sua senha'), '{Enter}')
    const fim = await dialogo.findByText(/Conta anonimizada/)
    expect(document.activeElement).not.toBe(document.body)
    expect(document.activeElement).toContainElement(fim)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('cancelar não envia, devolve o foco e esquece a senha', async () => {
    const chamadas = await abrirUsuarios()
    const dialogo = await abrirDialogo()
    await preencher(dialogo, { enviar: false })
    await userEvent.click(dialogo.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByRole('button', { name: 'Anonimizar a conta de Bia Diretora' })).toHaveFocus()
    expect(envios(chamadas)).toHaveLength(0)
    expect((await abrirDialogo()).getByLabelText('A sua senha')).toHaveValue('')
  })

  it.each([
    ['CONTA_ANONIMIZADA', 'Conta anonimizada'],
    ['ANONIMIZACAO_REAPLICADA', 'Anonimização refeita ao restaurar uma cópia'],
  ])('%s tem nome no histórico', (codigo, rotulo) => {
    expect(rotuloDaAcao(codigo)).toBe(rotulo)
  })
})
