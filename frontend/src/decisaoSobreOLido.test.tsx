import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { DIRETOR, erro, simularApi } from './test/api'
import { AGORA, BIA, COMO_ADMIN, avisoPara, detalheDaCobranca, detalheDaSaida } from './test/dados'

const COBRANCA = '/financeiro/cobrancas/c-1/'
const SAIDA = '/financeiro/saidas/s-1/'
const MOTIVO = { id: 'm-1', texto: 'Conferido', ativo: true, tipo_de_decisao: '' }

const pagamento = (id: string) => ({
  id,
  forma: 'COMPROVANTE',
  data_pagamento: '2026-11-10',
  recebedor: null,
  comprovante_disponivel: false,
  comprovante_nome: '',
  situacao: 'EM_VALIDACAO',
  decidido_por: null,
  motivo_texto: '',
  decisao_texto: '',
  registrado_em: AGORA,
  decidido_em: null,
})
const questionamento = (id: string) => ({
  id,
  texto: `Texto ${id}`,
  situacao: 'ABERTO',
  decisao: null,
  decidido_por: null,
  motivo_texto: '',
  decisao_texto: '',
  aberto_em: AGORA,
  decidido_em: null,
})
const prestacao = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  valor: '80.00',
  descricao: `Contas ${id}`,
  registrada_por: BIA,
  registrada_em: AGORA,
  situacao: 'VIGENTE',
  comprovante_disponivel: false,
  comprovante_nome: '',
  devolvida_por: null,
  motivo_devolucao_texto: '',
  texto_devolucao: '',
  devolvida_em: null,
  ...extra,
})

/** `lido` é o que estava na tela, entre um já encerrado e nada mais; `novo` é o que entrou no lugar. */
const CASOS = [
  {
    acao: 'Validar pagamento',
    tipo: 'financeiro.pagamento_validar',
    caminho: '/cobrancas/c-1',
    detalhe: COBRANCA,
    envio: `${COBRANCA}validar-pagamento/`,
    campo: 'pagamento_id',
    com: (id: string) =>
      detalheDaCobranca('c-1', {
        acoes: ['validar_pagamento', 'questionar'],
        pagamentos: [{ ...pagamento('antigo'), situacao: 'REJEITADO' }, pagamento(id)],
      }),
    codigo: 'PAGAMENTO_DESATUALIZADO',
    mensagem: 'O pagamento que você conferiu foi trocado por outro. Confira o atual antes de decidir.',
  },
  {
    acao: 'Rejeitar pagamento',
    tipo: 'financeiro.pagamento_rejeitar',
    caminho: '/cobrancas/c-1',
    detalhe: COBRANCA,
    envio: `${COBRANCA}rejeitar-pagamento/`,
    campo: 'pagamento_id',
    com: (id: string) =>
      detalheDaCobranca('c-1', { acoes: ['rejeitar_pagamento', 'questionar'], pagamentos: [pagamento(id)] }),
    codigo: 'PAGAMENTO_DESATUALIZADO',
    mensagem: 'O pagamento que você conferiu foi trocado por outro. Confira o atual antes de decidir.',
  },
  {
    acao: 'Decidir questionamento',
    tipo: 'financeiro.questionamento_decidir',
    caminho: '/cobrancas/c-1',
    detalhe: COBRANCA,
    envio: `${COBRANCA}questionamento/decidir/`,
    campo: 'questionamento_id',
    com: (id: string) =>
      detalheDaCobranca('c-1', {
        acoes: ['decidir_questionamento', 'questionar'],
        questionamentos: [{ ...questionamento('antigo'), situacao: 'DECIDIDO' }, questionamento(id)],
      }),
    codigo: 'QUESTIONAMENTO_DESATUALIZADO',
    mensagem: 'O questionamento que você leu já foi decidido, e há outro no lugar. Leia o atual antes de decidir.',
  },
  {
    acao: 'Devolver prestação',
    tipo: 'financeiro.prestacao_devolver',
    caminho: '/saidas/s-1',
    detalhe: SAIDA,
    envio: `${SAIDA}devolver-prestacao/`,
    campo: 'prestacao_id',
    com: (id: string) =>
      detalheDaSaida('s-1', {
        situacao: 'EM_CONFERENCIA',
        acoes: ['devolver_prestacao'],
        prestacoes: [prestacao('antiga', { situacao: 'DEVOLVIDA' }), prestacao(id)],
      }),
    codigo: 'PRESTACAO_DESATUALIZADA',
    mensagem: 'A prestação que você conferiu foi trocada por outra. Confira a atual antes de decidir.',
  },
  {
    acao: 'Liquidar',
    tipo: '',
    caminho: '/saidas/s-1',
    detalhe: SAIDA,
    envio: `${SAIDA}liquidar/`,
    campo: 'prestacao_id',
    com: (id: string) =>
      detalheDaSaida('s-1', { situacao: 'EM_CONFERENCIA', acoes: ['liquidar'], prestacoes: [prestacao(id)] }),
    codigo: 'PRESTACAO_DESATUALIZADA',
    mensagem: 'A prestação que você conferiu foi trocada por outra. Confira a atual antes de decidir.',
  },
]

type Caso = (typeof CASOS)[number]
const formulario = (nome: string) => within(screen.getByRole('form', { name: nome }))

function simular(caso: Caso, resposta: () => unknown) {
  const estado = { id: 'lido' }
  const chamadas = simularApi({
    ...COMO_ADMIN,
    [`GET ${caso.detalhe}`]: () => caso.com(estado.id),
    [`GET ${caso.detalhe}historico/`]: [],
    [`GET /aprovacoes/motivos/?tipo_de_decisao=${caso.tipo}`]: [MOTIVO],
    [`POST ${caso.envio}`]: resposta,
  })
  const envios = () => chamadas.filter((c) => c.metodo === 'POST').map((c) => c.corpo as Record<string, unknown>)
  const leituras = () => chamadas.filter((c) => c.metodo === 'GET' && c.caminho === caso.detalhe).length
  return { estado, envios, leituras }
}

afterEach(() => vi.unstubAllGlobals())

describe('a decisão vai com o que a pessoa leu (RF-057, RF-058, RF-062, RF-080, RF-081)', () => {
  it.each(CASOS)('$acao: manda o ID do vigente que estava na tela', async (caso) => {
    const { envios } = simular(caso, () => caso.com('lido'))
    abrir(caso.caminho)
    await userEvent.click(await screen.findByRole('button', { name: caso.acao }))
    await userEvent.click(formulario(caso.acao).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(envios()).toHaveLength(1))
    expect(envios()[0][caso.campo]).toBe('lido')
  })

  it.each(CASOS)('$acao: a atualização por trás do formulário não troca o ID', async (caso) => {
    // A primeira tentativa cai: a tela busca o detalhe de novo e passa a mostrar outro registro.
    let cair = true
    const { estado, envios, leituras } = simular(caso, () => {
      if (!cair) return erro(409, caso.codigo)
      throw new TypeError('Failed to fetch')
    })
    abrir(caso.caminho)
    await userEvent.click(await screen.findByRole('button', { name: caso.acao }))
    estado.id = 'novo'
    await userEvent.click(formulario(caso.acao).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(leituras()).toBe(2))
    await formulario(caso.acao).findByText(/O servidor não respondeu/)
    if (caso.campo === 'prestacao_id') expect(await screen.findByText(/Contas novo/)).toBeInTheDocument()

    cair = false
    await waitFor(() => expect(formulario(caso.acao).getByRole('button', { name: 'Confirmar' })).toBeEnabled())
    await userEvent.click(formulario(caso.acao).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(envios()).toHaveLength(2))
    expect(envios().map((corpo) => corpo[caso.campo])).toEqual(['lido', 'lido'])
  })

  it.each(CASOS)('$acao: o 409 diz o que houve, recarrega e fecha a decisão', async (caso) => {
    const { estado, envios, leituras } = simular(caso, () => erro(409, caso.codigo))
    abrir(caso.caminho)
    await userEvent.click(await screen.findByRole('button', { name: caso.acao }))
    const campo = formulario(caso.acao).getAllByRole('textbox')[0]
    await userEvent.type(campo, 'Conferi')
    estado.id = 'novo'
    await userEvent.click(formulario(caso.acao).getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText(caso.mensagem)).toHaveAttribute('role', 'alert')
    expect(screen.queryByRole('form', { name: caso.acao })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(leituras()).toBe(2))

    // Aberta de novo, depois de conferir, a decisão vai com o atual.
    await act(async () => new Promise((ok) => setTimeout(ok, 50)))
    expect(screen.getByText(caso.mensagem)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: caso.acao }))
    expect(formulario(caso.acao).getAllByRole('textbox')[0]).toHaveValue('')
    await userEvent.click(formulario(caso.acao).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(envios()).toHaveLength(2))
    expect(envios().map((corpo) => corpo[caso.campo])).toEqual(['lido', 'novo'])
  })
})

describe('prestar contas de um gasto que não aconteceu (RF-076)', () => {
  const PRESTAR = `${SAIDA}prestacoes/`

  function abrirPrestacao() {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      [`GET ${SAIDA}`]: detalheDaSaida('s-1', { situacao: 'RECURSO_ENVIADO', acoes: ['prestar_contas'] }),
      [`GET ${SAIDA}historico/`]: [],
      [`POST ${PRESTAR}`]: [201, {}],
    })
    abrir('/saidas/s-1')
    return () => chamadas.filter((c) => c.caminho === PRESTAR).map((c) => c.corpo)
  }

  it.each(['0', '0,00'])('com %s, pede o motivo antes de enviar e depois aceita', async (zero) => {
    const envios = abrirPrestacao()
    await userEvent.click(await screen.findByRole('button', { name: 'Prestar contas' }))
    const form = formulario('Prestar contas')
    await userEvent.type(form.getByLabelText('Total gasto (R$)'), zero)
    await userEvent.click(form.getByRole('button', { name: 'Confirmar' }))
    expect(await form.findByText('Explique por que o gasto não aconteceu.')).toBeInTheDocument()
    expect(envios()).toHaveLength(0)

    await userEvent.type(form.getByLabelText('Por que o gasto não aconteceu'), 'Jogo adiado')
    await userEvent.click(form.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(envios()).toEqual([{ valor: zero.replace(',', '.'), descricao: 'Jogo adiado' }]))
  })
})

describe('saída de solicitante desativado (RF-076, RF-078)', () => {
  const CAIO = { id: 'u-9', nome: 'Caio Saiu' }
  const abrirSaida = (solicitante: unknown, extra: Record<string, unknown> = {}) => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      [`GET ${SAIDA}`]: detalheDaSaida('s-1', {
        solicitante,
        situacao: 'RECURSO_ENVIADO',
        acoes: ['prestar_contas', 'devolver_sobra'],
        ...extra,
      }),
      [`GET ${SAIDA}historico/`]: [],
      [`POST ${SAIDA}liquidar/`]: erro(403, 'QUEM_PRESTOU_NAO_LIQUIDA'),
    })
    abrir('/saidas/s-1')
    return chamadas
  }

  it.each([
    ['Prestar contas', 'Você presta contas no lugar de Caio Saiu. Outra pessoa confere e liquida.'],
    ['Devolver sobra', 'Você devolve a sobra no lugar de Caio Saiu.'],
  ])('%s: diz no lugar de quem', async (acao, texto) => {
    abrirSaida(CAIO)
    await userEvent.click(await screen.findByRole('button', { name: acao }))
    expect(formulario(acao).getByText(texto)).toBeInTheDocument()
  })

  it('para o próprio solicitante, não diz', async () => {
    abrirSaida({ id: 'u-0', nome: 'Ana Admin' })
    await userEvent.click(await screen.findByRole('button', { name: 'Prestar contas' }))
    expect(screen.queryByText(/no lugar de/)).not.toBeInTheDocument()
  })

  it('a prestação feita por outra pessoa diz por quem, e a recusa de liquidar é clara', async () => {
    abrirSaida(CAIO, { situacao: 'EM_CONFERENCIA', acoes: ['liquidar'], prestacoes: [prestacao('p-1')] })
    expect(await screen.findByText(/Contas p-1 \(por Bia Diretora\)/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Liquidar' }))
    await userEvent.click(formulario('Liquidar').getByRole('button', { name: 'Confirmar' }))
    expect(
      await screen.findByText('Quem prestou as contas não pode conferi-las nem liquidar a saída.'),
    ).toBeInTheDocument()
  })
})

describe('editar um gasto (RF-041)', () => {
  const AVISO = 'O pedido volta para aprovação, e o envio do recurso é cancelado até lá.'
  it.each([
    ['APROVADA', true],
    ['EM_ANALISE', false],
  ])('em %s, avisa antes do envio: %s', async (situacao, avisa) => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/referencias-gastos/': { categorias_saida: [], setores: [] },
      'GET /aprovacoes/solicitacoes/s-7/historico/': [],
      'GET /aprovacoes/solicitacoes/s-7/': {
        id: 's-7',
        tipo: 'financeiro.gasto',
        tipo_nome: 'Solicitação de gasto',
        tem_valor: true,
        situacao,
        solicitante: BIA,
        aprovador_indicado: null,
        numero_da_versao_atual: 1,
        criada_em: AGORA,
        atualizada_em: AGORA,
        versoes: [
          {
            numero: 1,
            conteudo: {
              descricao: 'Frete',
              categoria_id: 'c',
              setor_id: 's',
              itens: [{ descricao: 'Van', valor: '80.00' }],
              cotacao_id: null,
            },
            valor: '80.00',
            resumo: 'Frete',
            autor: BIA,
            justificativa: '',
            criada_em: AGORA,
            decisao: null,
          },
        ],
        acoes: ['editar'],
      },
    })
    abrir('/solicitacoes/s-7')
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }))
    expect(!!formulario('Editar').queryByText(AVISO)).toBe(avisa)
  })
})

describe('sistema indisponível (503 INDISPONIVEL)', () => {
  const FORA = 'O sistema está indisponível no momento. Tente de novo em alguns minutos.'
  const fora = erro(503, 'INDISPONIVEL')

  it('ao entrar, não parece senha errada', async () => {
    simularApi({ ...COMO_ADMIN, 'GET /acesso/sessao/': { usuario: null }, 'POST /acesso/sessao/': fora })
    abrir('/entrar')
    await userEvent.type(await screen.findByLabelText('Nome de usuário ou e-mail'), 'ana')
    await userEvent.type(screen.getByLabelText('Senha'), 'uma-senha-comprida')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText(FORA)).toBeInTheDocument()
    expect(screen.queryByText(/inválidos/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Senha')).toHaveValue('uma-senha-comprida')
  })

  it('na consulta da sessão, não é "sem sessão"', async () => {
    simularApi({ ...COMO_ADMIN, 'GET /acesso/sessao/': fora })
    abrir('/preferencias')
    expect(await screen.findByText(FORA)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Entrar' })).not.toBeInTheDocument()
  })
})

describe('chave Pix de CNPJ com letras (RF-047)', () => {
  it('vai para a API como foi digitada', async () => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?todas=1': [],
      'GET /financeiro/chaves-pix/?todas=1': [],
      'POST /financeiro/chaves-pix/': [201, {}],
    })
    abrir('/configuracao/financeiro')
    const form = within(await screen.findByRole('form', { name: 'Nova chave Pix' }))
    await userEvent.selectOptions(form.getByLabelText('Tipo da chave'), 'CNPJ')
    await userEvent.type(form.getByLabelText('Chave'), '12.ABC.345/01DE-35')
    fireEvent.submit(screen.getByRole('form', { name: 'Nova chave Pix' }))
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cadastrar chave Pix' }),
    )
    await waitFor(() =>
      expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toMatchObject({
        tipo: 'CNPJ',
        chave: '12.ABC.345/01DE-35',
      }),
    )
  })
})

describe('avisos novos do financeiro', () => {
  it.each([
    ['financeiro.diretor_desativado_com_saidas', '/saidas', 'Saídas e gastos'],
    ['financeiro.envio_suspenso', '/saidas/s-1', 'Fretamento s-1'],
  ])('%s leva ao lugar certo', async (tipo, caminho, titulo) => {
    const aviso = avisoPara(caminho)
    aviso['GET /notificacoes/?limite=20'].itens[0].tipo = tipo
    simularApi({
      ...COMO_ADMIN,
      'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
      ...aviso,
      [`GET ${SAIDA}`]: detalheDaSaida('s-1'),
      [`GET ${SAIDA}historico/`]: [],
    })
    abrir('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Notificações' }))
    await userEvent.click(await screen.findByRole('button', { name: /Aviso do sino/ }))
    expect(await screen.findByRole('heading', { name: titulo, level: 1 })).toBeInTheDocument()
  })
})
