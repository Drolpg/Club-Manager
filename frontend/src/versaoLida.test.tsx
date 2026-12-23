import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { DIRETOR, SEM_GOOGLE, erro, simularApi, type Chamada } from './test/api'

// A decisão vale só para a versão que a pessoa tinha na tela ao abrir o formulário. Se o pedido muda, ela é
// avisada, confere a versão nova e só então decide; nada é reenviado sozinho (RF-036 a RF-038).

const BIA = { id: 'u-1', nome: 'Bia Diretora' }
const MUDOU = 'Este pedido mudou depois que você o abriu. Confira a versão atual antes de decidir.'
const NAO_VALE_MAIS =
  'Este pedido mudou depois que você o abriu, e esta ação não vale mais. Veja a situação atual.'
const JA_CONFERI = 'Já conferi a versão atual'
const DETALHE = '/aprovacoes/solicitacoes/s-1/'
const DECISOES = [
  ['Aprovar', 'aprovar'],
  ['Contestar', 'contestar'],
  ['Recusar', 'recusar'],
] as const

function versao(numero: number, valor: string) {
  return {
    numero,
    conteudo: { descricao: `Pedido da versão ${numero}` },
    valor,
    resumo: `Pedido da versão ${numero}`,
    autor: BIA,
    justificativa: '',
    criada_em: '2026-11-10T09:00:00-03:00',
    decisao: null,
  }
}

function solicitacao(extra: Record<string, unknown> = {}) {
  return {
    id: 's-1',
    tipo: 'teste.pedido',
    tipo_nome: 'Pedido de teste',
    tem_valor: true,
    situacao: 'EM_ANALISE',
    solicitante: BIA,
    aprovador_indicado: null,
    numero_da_versao_atual: 1,
    criada_em: '2026-11-10T09:00:00-03:00',
    atualizada_em: '2026-11-11T09:00:00-03:00',
    acoes: ['aprovar', 'contestar', 'recusar'],
    versoes: [versao(1, '100.00')],
    ...extra,
  }
}

const REENVIADA = solicitacao({
  numero_da_versao_atual: 2,
  versoes: [versao(1, '100.00'), versao(2, '10000.00')],
})

/** O detalhe vem como `antes` na primeira consulta e como `depois` nas seguintes. */
function abrirCom(rotas: Record<string, unknown>, depois: unknown, antes: unknown = solicitacao()) {
  let consultas = 0
  const motivo = [{ id: 'm-1', tipo_de_decisao: 'x', texto: 'Motivo do teste', ativo: true }]
  const chamadas = simularApi({
    'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
    'GET /permissoes/minhas/': {
      cargo: { id: 'c', nome: 'Diretor', ativo: true },
      setores: [],
      permissoes: [],
    },
    'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
    ...SEM_GOOGLE,
    'GET /aprovacoes/motivos/?tipo_de_decisao=solicitacao.aprovar': motivo,
    'GET /aprovacoes/motivos/?tipo_de_decisao=solicitacao.contestar': motivo,
    'GET /aprovacoes/motivos/?tipo_de_decisao=solicitacao.recusar': motivo,
    [`GET ${DETALHE}`]: () => (consultas++ === 0 ? antes : depois),
    [`GET ${DETALHE}historico/`]: [],
    ...rotas,
  })
  render(
    <MemoryRouter initialEntries={['/solicitacoes/s-1']}>
      <App />
    </MemoryRouter>,
  )
  return chamadas
}

async function preencher(rotulo: string) {
  const usuario = userEvent.setup()
  await usuario.click(await screen.findByRole('button', { name: rotulo }))
  const formulario = within(screen.getByRole('form', { name: rotulo }))
  await formulario.findByRole('option', { name: 'Motivo do teste' })
  await usuario.selectOptions(formulario.getByLabelText('Motivo'), 'm-1')
  await usuario.type(formulario.getByLabelText('Texto (opcional)'), 'Texto digitado')
  if (rotulo === 'Contestar') {
    await usuario.type(formulario.getByLabelText('Mensagem ao solicitante'), 'Mensagem digitada')
  }
  return { usuario, formulario, confirmar: () => formulario.getByRole('button', { name: 'Confirmar' }) }
}

const enviados = (chamadas: Chamada[], acao: string) =>
  chamadas.filter((c) => c.metodo === 'POST' && c.caminho === `${DETALHE}${acao}/`).map((c) => c.corpo)

const consultas = (chamadas: Chamada[]) =>
  chamadas.filter((c) => c.metodo === 'GET' && c.caminho === DETALHE).length

const desatualizada = erro(409, 'VERSAO_DESATUALIZADA', MUDOU)

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('a decisão leva a versão lida', () => {
  it.each(DECISOES)('%s manda a versão que estava na tela ao abrir o formulário', async (rotulo, acao) => {
    const chamadas = abrirCom({ [`POST ${DETALHE}${acao}/`]: REENVIADA }, REENVIADA, REENVIADA)
    const { usuario, confirmar } = await preencher(rotulo)

    await usuario.click(confirmar())

    await waitFor(() => expect(enviados(chamadas, acao)).toEqual([expect.objectContaining({ versao: 2 })]))
  })

  it.each(DECISOES)('%s recusada pela versão: avisa e espera a conferência', async (rotulo, acao) => {
    let respostas = 0
    const chamadas = abrirCom(
      { [`POST ${DETALHE}${acao}/`]: () => (respostas++ === 0 ? desatualizada : REENVIADA) },
      REENVIADA,
    )
    const { usuario, formulario, confirmar } = await preencher(rotulo)

    await usuario.click(confirmar())

    expect(await formulario.findByRole('button', { name: JA_CONFERI })).toBeInTheDocument()
    expect(formulario.getByRole('alert')).toHaveTextContent(MUDOU)
    expect(screen.getAllByText(MUDOU)).toHaveLength(1)
    expect(screen.getByRole('region', { name: 'Versão 2' })).toBeInTheDocument()
    expect(confirmar()).toBeDisabled()
    expect(formulario.getByLabelText('Texto (opcional)')).toHaveValue('Texto digitado')
    expect(enviados(chamadas, acao)).toEqual([expect.objectContaining({ versao: 1 })])

    await usuario.click(formulario.getByRole('button', { name: JA_CONFERI }))
    expect(screen.queryByText(MUDOU)).not.toBeInTheDocument()
    await usuario.click(confirmar())

    await waitFor(() => expect(enviados(chamadas, acao)).toHaveLength(2))
    expect(enviados(chamadas, acao)[1]).toMatchObject({ versao: 2, texto: 'Texto digitado' })
  })
})

describe('enquanto a versão nova não está na tela', () => {
  it('continua bloqueado e sem o botão de conferência', async () => {
    abrirCom({ [`POST ${DETALHE}aprovar/`]: desatualizada }, REENVIADA)
    const { usuario, formulario, confirmar } = await preencher('Aprovar')
    // A partir daqui, o detalhe só responde quando o teste mandar.
    const responder = fetch
    let soltar: () => void = () => undefined
    const preso = new Promise<void>((resolver) => (soltar = resolver))
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (url.endsWith(DETALHE)) await preso
      return responder(url, init)
    })

    await usuario.click(confirmar())
    await new Promise((resolver) => setTimeout(resolver, 50))
    expect(confirmar()).toBeDisabled()
    expect(formulario.queryByRole('button', { name: JA_CONFERI })).not.toBeInTheDocument()

    soltar()
    expect(await formulario.findByRole('button', { name: JA_CONFERI })).toBeInTheDocument()
  })

  it('sem conseguir a versão nova, mostra a recusa e não troca a versão guardada', async () => {
    const chamadas = abrirCom(
      { [`POST ${DETALHE}aprovar/`]: desatualizada },
      erro(500, 'ERRO_DE_TESTE', 'Falhou.'),
    )
    const { usuario, formulario, confirmar } = await preencher('Aprovar')

    await usuario.click(confirmar())
    expect(await formulario.findByRole('alert')).toHaveTextContent(MUDOU)
    expect(formulario.queryByRole('button', { name: JA_CONFERI })).not.toBeInTheDocument()
    await usuario.click(confirmar())

    await waitFor(() => expect(enviados(chamadas, 'aprovar')).toHaveLength(2))
    for (const corpo of enviados(chamadas, 'aprovar')) expect(corpo).toMatchObject({ versao: 1 })
  })
})

describe('o pedido mudou de situação', () => {
  it.each([
    ['nenhuma ação', []],
    ['outra ação', ['cancelar']],
  ])('e sobra %s: fecha o formulário e mostra a situação atual', async (_caso, acoes) => {
    const chamadas = abrirCom(
      { [`POST ${DETALHE}aprovar/`]: erro(422, 'NAO_ESTA_EM_ANALISE', 'A solicitação não está em análise.') },
      solicitacao({ situacao: 'RETIRADA', acoes }),
    )
    const { usuario, confirmar } = await preencher('Aprovar')

    await usuario.click(confirmar())

    expect(await screen.findByText('Retirada')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Aprovar' })).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(NAO_VALE_MAIS)
    expect(consultas(chamadas)).toBe(2)
  })
})
