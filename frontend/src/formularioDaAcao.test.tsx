import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { ADMIN, erro, simularApi, type Chamada } from './test/api'
import { AGORA, BIA, COMO_ADMIN, REFERENCIAS_DE_GASTOS, detalheDaCobranca, detalheDaSaida } from './test/dados'
import { segurar } from './test/segurar'

// RF-036, RF-055, RF-079: a resposta de uma ação só fecha o formulário dela. Quem abriu outro enquanto esperava não
// perde o que digitou, e fica sabendo como a primeira terminou.

const SOLICITACAO = '/aprovacoes/solicitacoes/s-1/'
const COBRANCA = '/financeiro/cobrancas/c-1/'
const SAIDA = '/financeiro/saidas/s-1/'

function solicitacao(extra: Record<string, unknown> = {}) {
  const versao = (numero: number) => ({
    numero,
    conteudo: { pedido: numero },
    valor: null,
    resumo: `Pedido da versão ${numero}`,
    autor: BIA,
    justificativa: '',
    criada_em: AGORA,
    decisao: null,
  })
  return {
    id: 's-1',
    tipo: 'teste.pedido',
    tipo_nome: 'Pedido de teste',
    tem_valor: false,
    situacao: 'EM_ANALISE',
    solicitante: BIA,
    aprovador_indicado: null,
    numero_da_versao_atual: 1,
    criada_em: AGORA,
    atualizada_em: AGORA,
    versoes: [versao(1), versao(2)],
    acoes: ['cancelar', 'reabrir', 'aprovar'],
    ...extra,
  }
}

const cobranca = (extra: Record<string, unknown> = {}) =>
  detalheDaCobranca('c-1', { acoes: ['questionar', 'isentar'], ...extra })
const saida = (extra: Record<string, unknown> = {}) =>
  detalheDaSaida('s-1', { acoes: ['devolver_sobra', 'liquidar', 'pedir_complemento'], ...extra })

interface Tela {
  nome: string
  caminho: string
  detalhe: string
  envio: string
  resposta: unknown
  rotas: Record<string, unknown>
  primeira: string
  segunda: string
  campo: string
}

const TELAS: Tela[] = [
  {
    nome: 'solicitação',
    caminho: '/solicitacoes/s-1',
    detalhe: SOLICITACAO,
    envio: `${SOLICITACAO}cancelar/`,
    resposta: solicitacao(),
    rotas: { [`GET ${SOLICITACAO}`]: solicitacao() },
    primeira: 'Cancelar',
    segunda: 'Reabrir',
    campo: 'Justificativa',
  },
  {
    nome: 'cobrança',
    caminho: '/cobrancas/c-1',
    detalhe: COBRANCA,
    envio: `${COBRANCA}questionar/`,
    resposta: cobranca(),
    rotas: { [`GET ${COBRANCA}`]: cobranca() },
    primeira: 'Questionar',
    segunda: 'Isentar',
    campo: 'Justificativa',
  },
  {
    nome: 'saída',
    caminho: '/saidas/s-1',
    detalhe: SAIDA,
    envio: `${SAIDA}devolucoes/`,
    resposta: [201, { id: 'ent-1' }],
    rotas: { [`GET ${SAIDA}`]: saida() },
    primeira: 'Devolver sobra',
    segunda: 'Liquidar',
    campo: 'Justificativa (obrigatória se houver excesso sem reembolso)',
  },
]

const FALHOU = erro(403, 'PERMISSION_DENIED')
const SEM_PERMISSAO = 'Você não tem permissão para fazer isso.'
const concluida = (acao: string) => `A ação "${acao}" foi concluída.`
const naoConcluida = (acao: string, motivo: string) => `A ação "${acao}" não foi concluída. ${motivo}`

const semResposta = (acao: string) =>
  `A ação "${acao}" ficou sem resposta e pode ter sido gravada. Confira a situação antes de repetir.`

const botao = (nome: string) => screen.getByRole('button', { name: nome })
const formulario = (nome: string) => screen.getByRole('form', { name: nome })
const consultas = (chamadas: Chamada[], caminho: string) =>
  chamadas.filter((c) => c.metodo === 'GET' && c.caminho === caminho).length

/** Confirma a primeira ação, com a resposta presa. */
async function confirmarSemResposta(tela: Tela, resposta: unknown = tela.resposta) {
  const chamadas = simularApi({
    ...COMO_ADMIN,
    ...tela.rotas,
    [`GET ${tela.detalhe}historico/`]: [],
    'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
    [`POST ${tela.envio}`]: resposta,
  })
  const { soltar } = segurar(`POST ${tela.envio}`)
  const user = userEvent.setup()
  abrir(tela.caminho)
  await user.click(await screen.findByRole('button', { name: tela.primeira }))
  await user.click(within(formulario(tela.primeira)).getByRole('button', { name: 'Confirmar' }))
  await waitFor(() => expect(chamadas.some((c) => c.caminho === tela.envio)).toBe(true))
  return { chamadas, user, responder: () => act(async () => soltar()) }
}

async function digitarNaSegunda(user: UserEvent, tela: Tela) {
  await user.click(botao(tela.segunda))
  await user.type(within(formulario(tela.segunda)).getByLabelText(tela.campo), 'Meu texto')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('resposta que chega com outro formulário aberto', () => {
  it.each(TELAS)('$nome: o sucesso não fecha o segundo, atualiza o detalhe e avisa', async (tela) => {
    const { chamadas, user, responder } = await confirmarSemResposta(tela)
    await digitarNaSegunda(user, tela)
    const antes = consultas(chamadas, tela.detalhe)

    await responder()

    await waitFor(() => expect(consultas(chamadas, tela.detalhe)).toBe(antes + 1))
    const segundo = within(formulario(tela.segunda))
    expect(segundo.getByLabelText(tela.campo)).toHaveValue('Meu texto')
    expect(segundo.getByRole('button', { name: 'Confirmar' })).toBeEnabled()
    expect(segundo.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText(concluida(tela.primeira))).toHaveAttribute('role', 'status')
  })

  it.each(TELAS)('$nome: a falha diz de qual ação é e não entra no segundo', async (tela) => {
    const { user, responder } = await confirmarSemResposta(tela, FALHOU)
    await digitarNaSegunda(user, tela)

    await responder()

    expect(await screen.findByRole('alert')).toHaveTextContent(naoConcluida(tela.primeira, SEM_PERMISSAO))
    const segundo = within(formulario(tela.segunda))
    expect(segundo.queryByRole('alert')).not.toBeInTheDocument()
    expect(segundo.getByLabelText(tela.campo)).toHaveValue('Meu texto')
  })

  it.each(TELAS)('$nome: a mesma ação reaberta é outro formulário', async (tela) => {
    const { user, responder } = await confirmarSemResposta(tela)
    await user.click(within(formulario(tela.primeira)).getByRole('button', { name: 'Fechar' }))
    await user.click(botao(tela.primeira))
    const campo = within(formulario(tela.primeira)).getAllByRole('textbox')[0]
    await user.type(campo, '123')

    await responder()

    expect(await screen.findByText(concluida(tela.primeira))).toBeInTheDocument()
    expect(within(formulario(tela.primeira)).getAllByRole('textbox')[0]).toHaveValue('123')
    expect(within(formulario(tela.primeira)).getByRole('button', { name: 'Confirmar' })).toBeEnabled()
  })

  it.each(TELAS)('$nome: com o formulário fechado antes da resposta, a falha aparece', async (tela) => {
    const { user, responder } = await confirmarSemResposta(tela, FALHOU)
    await user.click(within(formulario(tela.primeira)).getByRole('button', { name: 'Fechar' }))

    await responder()

    expect(await screen.findByRole('alert')).toHaveTextContent(naoConcluida(tela.primeira, SEM_PERMISSAO))
    await user.click(botao(tela.segunda))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('queda com outro formulário aberto', () => {
  it.each(TELAS)('$nome: diz que pode ter sido gravada e busca o detalhe de novo', async (tela) => {
    const { chamadas, user, responder } = await confirmarSemResposta(tela, () => {
      throw new TypeError('Failed to fetch')
    })
    await digitarNaSegunda(user, tela)
    const antes = consultas(chamadas, tela.detalhe)

    await responder()

    expect(await screen.findByRole('alert')).toHaveTextContent(semResposta(tela.primeira))
    await waitFor(() => expect(consultas(chamadas, tela.detalhe)).toBe(antes + 1))
    expect(within(formulario(tela.segunda)).getByLabelText(tela.campo)).toHaveValue('Meu texto')
  })
})

describe('resposta com o próprio formulário aberto', () => {
  it.each(TELAS)('$nome: o sucesso fecha, e a tela diz qual ação foi concluída', async (tela) => {
    const { responder } = await confirmarSemResposta(tela)

    await responder()

    await waitFor(() => expect(screen.queryByRole('form', { name: tela.primeira })).not.toBeInTheDocument())
    expect(screen.getByText(concluida(tela.primeira))).toHaveAttribute('role', 'status')
  })

  it.each(TELAS)('$nome: a falha fica no formulário, e clicar de novo na ação não o apaga', async (tela) => {
    const { user, responder } = await confirmarSemResposta(tela, FALHOU)
    const [campo] = within(formulario(tela.primeira)).getAllByRole('textbox')
    await user.type(campo, '123')

    await responder()
    expect(await within(formulario(tela.primeira)).findByRole('alert')).toHaveTextContent(SEM_PERMISSAO)
    await user.click(botao(tela.primeira))

    expect(within(formulario(tela.primeira)).getAllByRole('textbox')[0]).toHaveValue('123')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
  })
})

describe('versão lida no segundo formulário', () => {
  const [TELA] = TELAS
  const VERSAO_2 = solicitacao({ numero_da_versao_atual: 2 })
  const JA_CONFERI = 'Já conferi a versão atual'
  const MOTIVOS = 'GET /aprovacoes/motivos/?tipo_de_decisao=solicitacao.aprovar'

  function comVersaoNova(aprovar: unknown): Tela {
    let consultasDoDetalhe = 0
    return {
      ...TELA,
      rotas: {
        [`GET ${SOLICITACAO}`]: () => (consultasDoDetalhe++ === 0 ? solicitacao() : VERSAO_2),
        [MOTIVOS]: [],
        [`POST ${SOLICITACAO}aprovar/`]: aprovar,
      },
    }
  }
  const versoes = (chamadas: Chamada[]) =>
    chamadas
      .filter((c) => c.caminho === `${SOLICITACAO}aprovar/`)
      .map((c) => (c.corpo as { versao: number }).versao)

  it('a versão nova que vem com a recarga ainda pede a conferência', async () => {
    const { chamadas, user, responder } = await confirmarSemResposta(comVersaoNova(VERSAO_2))
    await user.click(botao('Aprovar'))
    await user.type(within(formulario('Aprovar')).getByLabelText('Texto (opcional)'), 'De acordo')

    await responder()

    const aprovar = within(formulario('Aprovar'))
    await user.click(await aprovar.findByRole('button', { name: JA_CONFERI }))
    expect(aprovar.getByLabelText('Texto (opcional)')).toHaveValue('De acordo')
    await user.click(aprovar.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(versoes(chamadas)).toEqual([2]))
  })

  it('duas recargas ao mesmo tempo não prendem o segundo formulário', async () => {
    const { user, responder } = await confirmarSemResposta(
      comVersaoNova(erro(409, 'VERSAO_DESATUALIZADA')),
    )
    await user.click(botao('Aprovar'))
    const recarga = segurar(`GET ${SOLICITACAO}`)
    await user.click(within(formulario('Aprovar')).getByRole('button', { name: 'Confirmar' }))
    await act(async () => undefined)

    await responder()
    await act(async () => recarga.soltar())

    const aprovar = within(formulario('Aprovar'))
    await user.click(await aprovar.findByRole('button', { name: JA_CONFERI }))
    await waitFor(() => expect(aprovar.getByRole('button', { name: 'Confirmar' })).toBeEnabled())
  })
})

describe('cancelar a solicitação, na saída', () => {
  const CANCELAR = 'Cancelar solicitação'
  const MOTIVO = 'Motivo do cancelamento'
  const ENVIO = '/aprovacoes/solicitacoes/sol-s-1/cancelar/'
  // O botão só aparece para quem pediu a saída, antes do primeiro envio de recurso.
  const doProprio = saida({ solicitante: ADMIN })
  const TELA: Tela = {
    ...TELAS[2],
    envio: ENVIO,
    resposta: { id: 'sol-s-1', situacao: 'CANCELADA' },
    rotas: { [`GET ${SAIDA}`]: doProprio },
    primeira: CANCELAR,
  }
  const motivo = () => within(formulario(CANCELAR)).getByLabelText(MOTIVO)

  it('dois cliques no mesmo instante mandam um pedido só', async () => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      ...TELA.rotas,
      [`GET ${SAIDA}historico/`]: [],
      [`POST ${ENVIO}`]: TELA.resposta,
    })
    const { soltar } = segurar(`POST ${ENVIO}`)
    const user = userEvent.setup()
    abrir(TELA.caminho)
    await user.click(await screen.findByRole('button', { name: CANCELAR }))
    const confirmar = within(formulario(CANCELAR)).getByRole('button', { name: 'Confirmar' })

    await act(async () => {
      confirmar.click()
      confirmar.click()
    })

    expect(chamadas.filter((c) => c.caminho === ENVIO)).toHaveLength(1)
    await act(async () => soltar())
  })

  it('reaberto antes da resposta, não fecha nem perde o motivo digitado', async () => {
    const { chamadas, user, responder } = await confirmarSemResposta(TELA)
    await user.click(within(formulario(CANCELAR)).getByRole('button', { name: 'Fechar' }))
    await user.click(botao(CANCELAR))
    await user.type(motivo(), 'Evento adiado')
    const antes = consultas(chamadas, SAIDA)

    await responder()

    await waitFor(() => expect(consultas(chamadas, SAIDA)).toBe(antes + 1))
    expect(motivo()).toHaveValue('Evento adiado')
    expect(screen.getByText(concluida(CANCELAR))).toBeInTheDocument()
  })

  it('com o formulário fechado antes da resposta, a falha diz de qual ação é', async () => {
    const { user, responder } = await confirmarSemResposta(TELA, FALHOU)
    await user.click(within(formulario(CANCELAR)).getByRole('button', { name: 'Fechar' }))

    await responder()

    expect(await screen.findByRole('alert')).toHaveTextContent(naoConcluida(CANCELAR, SEM_PERMISSAO))
  })

  it('com o formulário aberto, a falha fica nele, com o motivo digitado', async () => {
    const { user, responder } = await confirmarSemResposta(TELA, FALHOU)
    await user.type(motivo(), 'Evento adiado')

    await responder()

    const alerta = await screen.findByRole('alert')
    expect(alerta).toHaveTextContent(SEM_PERMISSAO)
    expect(formulario(CANCELAR)).toContainElement(alerta)
    expect(motivo()).toHaveValue('Evento adiado')
  })
})

describe('ações que somem do detalhe', () => {
  it('cobrança: o segundo formulário sai, e a tela diz que a ação não vale mais', async () => {
    const [, tela] = TELAS
    const semAcoes = cobranca({ acoes: [] })
    let consultasDoDetalhe = 0
    const { user, responder } = await confirmarSemResposta(
      { ...tela, rotas: { [`GET ${COBRANCA}`]: () => (consultasDoDetalhe++ === 0 ? cobranca() : semAcoes) } },
      semAcoes,
    )
    await digitarNaSegunda(user, tela)

    await responder()

    expect(await screen.findByText(concluida('Questionar'))).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Isentar' })).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Esta cobrança mudou depois que você a abriu, e esta ação não vale mais. Veja a situação atual.',
    )
  })
})

describe('chave do envio', () => {
  it('saída: a de uma ação que caiu não passa para outra', async () => {
    const [, , tela] = TELAS
    const { user } = await confirmarSemResposta(tela)
    const base = globalThis.fetch
    const chaves: [string, string | undefined][] = []
    let derrubar: () => void = () => undefined
    vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
      if (init.method !== 'POST') return base(url, init)
      const cabecalhos = init.headers as Record<string, string>
      chaves.push([url.replace('/api/v1', ''), cabecalhos['Idempotency-Key']])
      await new Promise<void>((resolver) => (derrubar = resolver))
      throw new TypeError('Failed to fetch')
    })
    await user.click(botao('Pedir complemento'))
    await user.click(botao('Devolver sobra'))
    await user.click(within(formulario('Devolver sobra')).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(chaves).toHaveLength(1))
    await user.click(botao('Pedir complemento'))

    await act(async () => derrubar())

    const aviso = await screen.findByRole('alert')
    expect(aviso).toHaveTextContent(semResposta('Devolver sobra'))
    const complemento = within(formulario('Pedir complemento'))
    await user.type(complemento.getByLabelText('Descrição do item 1'), 'Pedágio')
    await waitFor(() => expect(complemento.getByRole('button', { name: 'Confirmar' })).toBeEnabled())
    await user.click(complemento.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(chaves).toHaveLength(2))
    expect(chaves[0][1]).toBeTruthy()
    expect(chaves[1][1]).toBeTruthy()
    expect(chaves[1][1]).not.toBe(chaves[0][1])
  })
})

const cair = () => {
  throw new TypeError('Failed to fetch')
}

/** Confirma a primeira ação, fecha o formulário e só então deixa a resposta chegar. */
async function fecharAntesDaResposta(tela: Tela, resposta: unknown) {
  const envio = await confirmarSemResposta(tela, resposta)
  await envio.user.click(within(formulario(tela.primeira)).getByRole('button', { name: 'Fechar' }))
  const antes = consultas(envio.chamadas, tela.detalhe)
  await envio.responder()
  return { ...envio, novasConsultas: () => consultas(envio.chamadas, tela.detalhe) - antes }
}

describe('só a recusa da API prova que a ação não foi gravada', () => {
  const SEM_PROVA: [string, unknown][] = [
    ['queda', cair],
    ['504 do proxy, sem envelope', [504, {}]],
    ['500 com envelope', erro(500, 'INTERNAL_ERROR')],
    ['403 sem envelope', [403, {}]],
  ]
  const casos = TELAS.flatMap((tela) =>
    SEM_PROVA.map(([caso, falha]) => ({ nome: tela.nome, caso, tela, falha })),
  )

  it.each(casos)('$nome, $caso: pode ter sido gravada, e busca o detalhe', async ({ tela, falha }) => {
    const { novasConsultas } = await fecharAntesDaResposta(tela, falha)

    expect(await screen.findByRole('alert')).toHaveTextContent(semResposta(tela.primeira))
    await waitFor(() => expect(novasConsultas()).toBe(1))
  })

  it.each([
    [401, 'NOT_AUTHENTICATED'],
    [403, 'PERMISSION_DENIED'],
    [429, 'MUITAS_TENTATIVAS'],
  ])('%i %s, no envelope da API: não foi concluída', async (status, code) => {
    const { novasConsultas } = await fecharAntesDaResposta(TELAS[2], erro(status, code))

    expect(await screen.findByRole('alert')).toHaveTextContent('"Devolver sobra" não foi concluída.')
    expect(novasConsultas()).toBe(0)
  })
})

describe('a mesma devolução refeita depois de ficar sem resposta', () => {
  const [, , TELA] = TELAS

  async function devolver(user: UserEvent) {
    await user.click(botao('Devolver sobra'))
    const devolucao = within(formulario('Devolver sobra'))
    await user.type(devolucao.getByLabelText('Valor devolvido (R$)'), '10')
    await user.click(devolucao.getByRole('button', { name: 'Confirmar' }))
  }

  async function pedirComplemento(user: UserEvent) {
    await user.click(botao('Pedir complemento'))
    const complemento = within(formulario('Pedir complemento'))
    await user.type(complemento.getByLabelText('Descrição do item 1'), 'Pedágio')
    await waitFor(() => expect(complemento.getByRole('button', { name: 'Confirmar' })).toBeEnabled())
    await user.click(complemento.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() =>
      expect(screen.queryByRole('form', { name: 'Pedir complemento' })).not.toBeInTheDocument(),
    )
  }

  it.each([
    ['com o formulário fechado e reaberto', false],
    ['com um complemento aceito entre as duas', true],
  ])('repete a chave, %s', async (_caso, comComplemento) => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      ...TELA.rotas,
      [`GET ${SAIDA}historico/`]: [],
      'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
      [`POST ${TELA.envio}`]: [504, {}],
      [`POST ${SAIDA}complementos/`]: [201, { id: 'comp-1' }],
    })
    const { soltar } = segurar(`POST ${TELA.envio}`, 1)
    const envios = () => chamadas.filter((c) => c.caminho === TELA.envio)
    const user = userEvent.setup()
    abrir(TELA.caminho)
    await screen.findByRole('button', { name: 'Devolver sobra' })
    await devolver(user)
    await waitFor(() => expect(envios()).toHaveLength(1))
    await user.click(within(formulario('Devolver sobra')).getByRole('button', { name: 'Fechar' }))
    await act(async () => soltar())
    await screen.findByRole('alert')
    if (comComplemento) await pedirComplemento(user)

    await devolver(user)

    await waitFor(() => expect(envios()).toHaveLength(2))
    const [um, dois] = envios()
    expect(dois.corpo).toEqual(um.corpo)
    expect(um.cabecalhos['Idempotency-Key']).toBeTruthy()
    expect(dois.cabecalhos['Idempotency-Key']).toBe(um.cabecalhos['Idempotency-Key'])
  })
})

describe('recarga que não termina', () => {
  const TELA: Tela = {
    ...TELAS[0],
    rotas: { ...TELAS[0].rotas, [`POST ${SOLICITACAO}reabrir/`]: erro(422, 'TRANSICAO_INVALIDA') },
  }
  const confirmar = () => within(formulario('Reabrir')).getByRole('button', { name: 'Confirmar' })

  it('a de uma ação aceita não prende o formulário seguinte', async () => {
    const { chamadas, user, responder } = await confirmarSemResposta(TELA)
    const antes = consultas(chamadas, SOLICITACAO)
    segurar(`GET ${SOLICITACAO}`, 1)
    await responder()
    await waitFor(() => expect(consultas(chamadas, SOLICITACAO)).toBe(antes + 1))

    await user.click(botao('Reabrir'))
    await user.click(confirmar())

    expect(await within(formulario('Reabrir')).findByRole('alert')).toBeInTheDocument()
    await waitFor(() => expect(confirmar()).toBeEnabled())
  })

  it('a que começa depois não prende o formulário que já esperava a sua', async () => {
    const { chamadas, user, responder } = await confirmarSemResposta(TELA)
    const antes = consultas(chamadas, SOLICITACAO)
    const daSegunda = segurar(`GET ${SOLICITACAO}`, 1)
    await user.click(botao('Reabrir'))
    await user.click(confirmar())
    await waitFor(() => expect(consultas(chamadas, SOLICITACAO)).toBe(antes + 1))
    segurar(`GET ${SOLICITACAO}`, 2)
    await responder()
    await waitFor(() => expect(consultas(chamadas, SOLICITACAO)).toBe(antes + 2))
    expect(confirmar()).toBeDisabled()

    await act(async () => daSegunda.soltar())

    expect(await within(formulario('Reabrir')).findByRole('alert')).toBeInTheDocument()
    await waitFor(() => expect(confirmar()).toBeEnabled())
  })
})

describe('cobrança: o detalhe antigo não volta por cima do novo', () => {
  const [, TELA] = TELAS
  const ISENTA = cobranca({ situacao: 'ISENTA', acoes: [] })
  const botaoIsentar = () => screen.queryByRole('button', { name: 'Isentar' })

  async function isentar(user: UserEvent) {
    await user.click(botao('Isentar'))
    await user.click(within(formulario('Isentar')).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(botaoIsentar()).not.toBeInTheDocument())
  }

  it('quando a primeira ação cai depois de a segunda ser aceita, e a recarga também cai', async () => {
    let foraDoAr = false
    let atual = cobranca()
    const rotas = {
      [`GET ${COBRANCA}`]: () => (foraDoAr ? cair() : atual),
      [`POST ${COBRANCA}isentar/`]: () => (atual = ISENTA),
    }
    const { user, responder } = await confirmarSemResposta({ ...TELA, rotas }, cair)
    await isentar(user)
    foraDoAr = true

    await responder()

    await screen.findByText(semResposta('Questionar'))
    expect(botaoIsentar()).not.toBeInTheDocument()
  })

  it('quando uma recarga pedida antes da segunda ação termina depois dela', async () => {
    const antiga = cobranca()
    let cargas = 0
    const rotas = {
      // 1ª: a abertura; 2ª: depois da queda, atrasada; 3ª: depois da isenção, que cai.
      [`GET ${COBRANCA}`]: () => (++cargas === 3 ? cair() : antiga),
      [`POST ${COBRANCA}isentar/`]: ISENTA,
    }
    const { user, responder } = await confirmarSemResposta({ ...TELA, rotas }, cair)
    await user.click(within(formulario('Questionar')).getByRole('button', { name: 'Fechar' }))
    const recarga = segurar(`GET ${COBRANCA}`, 1)
    await responder()
    await waitFor(() => expect(cargas).toBe(2))
    await isentar(user)
    await waitFor(() => expect(cargas).toBe(3))

    await act(async () => recarga.soltar())

    expect(botaoIsentar()).not.toBeInTheDocument()
  })
})

describe('o aviso de que a ação pode ter sido gravada', () => {
  it.each(TELAS)('$nome: continua ao reabrir a mesma ação e ao abrir outra', async (tela) => {
    const { user, novasConsultas } = await fecharAntesDaResposta(tela, cair)
    await waitFor(() => expect(novasConsultas()).toBe(1))

    await user.click(botao(tela.primeira))
    expect(screen.getByText(semResposta(tela.primeira))).toBeInTheDocument()
    await user.click(botao(tela.segunda))

    expect(screen.getByText(semResposta(tela.primeira))).toBeInTheDocument()
  })

  async function liquidarDepoisDaQueda(recargaCai: boolean) {
    let foraDoAr = false
    const rotas = {
      [`GET ${SAIDA}`]: () => (foraDoAr ? cair() : saida()),
      [`POST ${SAIDA}liquidar/`]: saida(),
    }
    const { user, novasConsultas } = await fecharAntesDaResposta({ ...TELAS[2], rotas }, cair)
    await waitFor(() => expect(novasConsultas()).toBe(1))
    expect(screen.getByText(semResposta('Devolver sobra'))).toBeInTheDocument()
    foraDoAr = recargaCai
    await user.click(botao('Liquidar'))
    await user.click(within(formulario('Liquidar')).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(novasConsultas()).toBe(2))
  }

  it('sai quando uma recarga pedida depois dele termina bem', async () => {
    await liquidarDepoisDaQueda(false)

    await waitFor(() => expect(screen.queryByText(semResposta('Devolver sobra'))).not.toBeInTheDocument())
  })

  it('fica quando a recarga pedida depois dele falha', async () => {
    await liquidarDepoisDaQueda(true)

    expect(await screen.findByText(/Não foi possível falar com o servidor/)).toBeInTheDocument()
    expect(screen.getByText(semResposta('Devolver sobra'))).toBeInTheDocument()
  })
})

describe('recusa que pode ser da repetição de um envio já gravado', () => {
  // O navegador pode reenviar sozinho: a primeira grava, e a segunda recebe a recusa pela situação.
  const MOTIVO = 'O registro já mudou.'
  const naoAceita = (acao: string) =>
    `A API não aceitou a ação "${acao}" agora: ${MOTIVO} Veja a situação atual antes de repetir.`
  const casos = TELAS.flatMap((tela) =>
    [409, 422].map((status) => ({ nome: tela.nome, tela, status, falha: erro(status, 'OUTRO_CODIGO', MOTIVO) })),
  )

  it.each(casos)('$nome, $status: não afirma que falhou, e busca o detalhe', async ({ tela, falha }) => {
    const { novasConsultas } = await fecharAntesDaResposta(tela, falha)

    expect(await screen.findByRole('alert')).toHaveTextContent(naoAceita(tela.primeira))
    expect(screen.queryByText(/não foi concluída/)).not.toBeInTheDocument()
    await waitFor(() => expect(novasConsultas()).toBe(1))
  })

  it.each(TELAS)('$nome: o aviso continua ao abrir outra ação', async (tela) => {
    const { user, novasConsultas } = await fecharAntesDaResposta(tela, erro(422, 'OUTRO_CODIGO', MOTIVO))
    await waitFor(() => expect(novasConsultas()).toBe(1))

    await user.click(botao(tela.segunda))

    expect(screen.getByText(naoAceita(tela.primeira))).toBeInTheDocument()
  })

  it('o aviso sai com uma recarga pedida depois dele', async () => {
    const [, , tela] = TELAS
    const rotas = { ...tela.rotas, [`POST ${SAIDA}liquidar/`]: saida() }
    const { user, novasConsultas } = await fecharAntesDaResposta(
      { ...tela, rotas },
      erro(422, 'OUTRO_CODIGO', MOTIVO),
    )
    await waitFor(() => expect(novasConsultas()).toBe(1))
    expect(screen.getByText(naoAceita(tela.primeira))).toBeInTheDocument()

    await user.click(botao('Liquidar'))
    await user.click(within(formulario('Liquidar')).getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(screen.queryByText(naoAceita(tela.primeira))).not.toBeInTheDocument())
  })

  it.each(casos)('$nome, $status, com o formulário aberto: a mensagem de sempre', async ({ tela, falha }) => {
    const { chamadas, user, responder } = await confirmarSemResposta(tela, falha)
    const [campo] = within(formulario(tela.primeira)).getAllByRole('textbox')
    await user.type(campo, '123')
    const antes = consultas(chamadas, tela.detalhe)

    await responder()

    expect(await within(formulario(tela.primeira)).findByRole('alert')).toHaveTextContent(MOTIVO)
    await waitFor(() => expect(consultas(chamadas, tela.detalhe)).toBe(antes + 1))
    expect(within(formulario(tela.primeira)).getAllByRole('textbox')[0]).toHaveValue('123')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.queryByText(/não aceitou/)).not.toBeInTheDocument()
  })

  it.each([
    [400, 'VALIDATION_ERROR'],
    [404, 'NOT_FOUND'],
  ])('%i continua dizendo que não foi concluída, sem buscar o detalhe', async (status, code) => {
    const { novasConsultas } = await fecharAntesDaResposta(TELAS[2], erro(status, code))

    expect(await screen.findByRole('alert')).toHaveTextContent('"Devolver sobra" não foi concluída.')
    expect(novasConsultas()).toBe(0)
  })
})
