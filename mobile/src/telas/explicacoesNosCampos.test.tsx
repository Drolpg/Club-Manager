// O ícone de informação em cada campo cujo nome não basta, com o texto do catálogo.
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { abrirDetalhe, apiDoDetalhe, MOTIVOS } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { abrirCatalogo, apiDosCatalogos } from '@/test/catalogosFalsos'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { entradaFalsa, rotasDeEntradas, rotasDoDetalheDaEntrada } from '@/test/entradasERecorrenciasFalso'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { referenciasDoGasto } from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPainel } from '@/test/painelFalso'
import {
  CONCESSOES,
  detalhe as acessoDoUsuario,
  REFERENCIAS,
  referencias,
  rotaDoDetalhe,
} from '@/test/permissoesFalsas'
import { abrirRelatorios, apiDosRelatorios } from '@/test/relatoriosFalsos'
import {
  complementoFalso,
  detalheDaSaidaFalso,
  devolucaoFalsa,
  rotasDeSaidas,
  rotasDoDetalheDaSaida,
  SAIDA_ID,
} from '@/test/saidasELancamentosFalso'
import {
  abrirUsuario,
  apiDaAdministracao,
  idDoUsuario,
  listaDeAparelhos,
  listaDeUsuarios,
  rotaDasSessoes,
  rotaDoHistoricoDoUsuario,
  USUARIOS,
  usuarioDoAdmin,
} from '@/test/usuariosFalsos'
import { TEXTOS } from '@/textos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock('expo-document-picker', () => jest.requireActual('@/test/comprovantesFalsos').documentPickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const { campos, relatorios } = TEXTOS.explicacoes
type Explicacao = { campo: string; texto: string }

const COBRANCA = '0190e000-0000-7000-8000-000000000101'
const ENTRADA = '0190e000-0000-7000-8000-000000000202'

async function noFinanceiro(destino: string, rotas: Record<string, Responder> = {}) {
  await abrirApp(
    apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...rotasDeEntradas([]),
        ...rotasDeSaidas(),
        'GET /api/v1/financeiro/pessoas/': () => json(200, [PESSOA_BRUNO]),
        'GET /api/v1/financeiro/motivos/': () => json(200, []),
        ...rotas,
      }),
    ),
  )
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino as Href))
}

const naCobranca = (parcial: Parameters<typeof detalheDaCobranca>[0]) =>
  noFinanceiro(`/cobranca/${COBRANCA}`, {
    [`GET /api/v1/financeiro/cobrancas/${COBRANCA}/`]: () =>
      json(200, detalheDaCobranca({ id: COBRANCA, ...parcial })),
    [`GET /api/v1/financeiro/cobrancas/${COBRANCA}/historico/`]: () => json(200, []),
  })

const naSaida = (parcial: Parameters<typeof detalheDaSaidaFalso>[0], rotas: Record<string, Responder> = {}) =>
  noFinanceiro(`/saida/${SAIDA_ID}`, { ...rotasDoDetalheDaSaida(detalheDaSaidaFalso(parcial)), ...rotas })

const tocar = async (nome: string) => fireEvent.press(await screen.findByRole('button', { name: nome }))

const naAba = (aba: string, acao: string) => async () => {
  await noFinanceiro('/', { 'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: [acao] }) })
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: aba }))
}

async function noUsuario() {
  const id = idDoUsuario(1)
  const api = apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
    [rotaDoDetalhe(id)]: () => json(200, acessoDoUsuario({ acoes: ['classificar'] })),
    [REFERENCIAS]: () => json(200, referencias()),
    [CONCESSOES]: () => json(200, []),
    [rotaDoHistoricoDoUsuario(id)]: () => json(200, []),
    [rotaDasSessoes(id)]: listaDeAparelhos(),
  })
  await abrirUsuario(api, id)
}

const CASOS: [onde: string, abrir: () => Promise<unknown>, explicacoes: Explicacao[]][] = [
  [
    'Início',
    () => abrirApp(apiDoPainel()),
    [
      campos.saldoLivre,
      campos.saldoAcumulado,
      campos.comprometido,
      campos.esperandoValidacao,
      campos.entradasDoMes,
      campos.saidasDoMes,
      campos.inadimplencia,
    ],
  ],
  ['caixa das saídas', naAba('Saídas', 'ver_saidas'), [campos.comprometido]],
  ['lista de entradas', naAba('Entradas', 'ver_entradas'), [campos.totalValidado]],
  ['nova entrada', () => noFinanceiro('/entrada/nova'), [campos.origem, campos.evidencia]],
  ['nova cobrança', () => noFinanceiro('/cobranca/nova'), [campos.limiteDeInadimplencia]],
  [
    'nova recorrência',
    () => noFinanceiro('/recorrencia/nova'),
    [campos.diaDoVencimento, campos.antecedencia, campos.limiteDeInadimplencia, campos.aPartirDe],
  ],
  ['nova suspensão', () => noFinanceiro('/suspensao/nova'), [campos.suspensao]],
  [
    'cobrança em validação',
    () => naCobranca({ situacao: 'EM_VALIDACAO', acoes: [] }),
    [campos.emValidacao],
  ],
  ...(['isentar', 'cancelar', 'perdoar', 'renegociar', 'estornar'] as const).map(
    (acao): (typeof CASOS)[number] => [
      `cobrança, ${acao}`,
      async () => {
        await naCobranca({ acoes: [acao] })
        await tocar(campos[acao].campo)
      },
      [campos[acao]],
    ],
  ),
  [
    'estornar entrada',
    async () => {
      const entrada = entradaFalsa({ id: ENTRADA, situacao: 'VALIDADA', acoes: ['estornar'] })
      await noFinanceiro(`/entrada/${ENTRADA}`, rotasDoDetalheDaEntrada(entrada))
      await fireEvent.press(await screen.findByTestId('acao-entrada-estornar'))
    },
    [campos.estornar],
  ],
  [
    'detalhe da saída',
    () => naSaida({ devolucoes: [devolucaoFalsa()], complementos: [complementoFalso()] }),
    [campos.prestacao, campos.sobra, campos.complemento],
  ],
  [
    'prestar contas',
    async () => {
      await naSaida({ acoes: ['prestar_contas'] })
      await tocar('Prestar contas')
    },
    [campos.descricaoDaPrestacao],
  ],
  [
    'devolver sobra',
    async () => {
      await naSaida({ acoes: ['devolver_sobra'] })
      await tocar('Devolver sobra')
    },
    [campos.sobra, campos.evidencia],
  ],
  [
    'liquidar',
    async () => {
      await naSaida({ acoes: ['liquidar'] })
      await tocar('Liquidar')
    },
    [campos.liquidar],
  ],
  [
    'estornar gasto',
    async () => {
      await naSaida({ acoes: ['estornar'] })
      await tocar('Estornar')
    },
    [campos.estornarGasto],
  ],
  [
    'pedir complemento, indicando quem decide',
    async () => {
      await naSaida(
        { acoes: ['pedir_complemento'] },
        {
          'GET /api/v1/financeiro/referencias-gastos/': () =>
            json(
              200,
              referenciasDoGasto({ precisa_indicar_aprovador: true, aprovadores_elegiveis: [PESSOA_BRUNO] }),
            ),
        },
      )
      await tocar('Pedir complemento')
    },
    [campos.complemento, campos.aprovadorIndicado],
  ],
  [
    'contestar',
    async () => {
      await abrirDetalhe(apiDoDetalhe({ acoes: ['contestar'] }, { [MOTIVOS]: () => json(200, []) }))
      await tocar('Contestar')
    },
    [campos.contestar],
  ],
  ['classificação e permissões do usuário', noUsuario, [campos.cargo, campos.setor, campos.acessoTotal]],
  ['chaves Pix', () => abrirCatalogo(apiDosCatalogos(), '/chaves-pix', 'Chaves Pix'), [campos.chavePadrao]],
  [
    'relatórios',
    () => abrirRelatorios(apiDosRelatorios()),
    [relatorios.EXTRATO!, relatorios.FLUXO_DE_CAIXA!, relatorios.MEUS_DADOS!],
  ],
]

it.each(CASOS)('%s', async (_onde, abrir, explicacoes) => {
  await abrir()
  for (const { campo, texto } of explicacoes) {
    const icones = await screen.findAllByRole('button', { name: TEXTOS.explicacoes.oQueE(campo) })
    await fireEvent.press(icones[0]!)
    expect(within(screen.getByTestId('informacao-quadro')).getByText(texto)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Entendi' }))
    expect(screen.queryByTestId('informacao-quadro')).toBeNull()
  }
})

it('um relatório que o app não conhece fica sem ícone, e continua à mão', async () => {
  const novo = { codigo: 'NOVO', nome: 'Novo', formatos: ['PDF'], parametros: 'PERIODO' }
  await abrirRelatorios(apiDosRelatorios({ 'GET /api/v1/relatorios/tipos/': () => json(200, [novo]) }))
  expect(await screen.findByRole('radio', { name: 'Novo' })).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: /^O que é/ })).toBeNull()
})
