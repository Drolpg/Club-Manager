// Uma lista vazia diz o que fazer: com filtro ou busca, limpar; sem filtro, de onde os itens vêm.
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router, type Href } from 'expo-router'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { abrirAprovacoes, apiDasAprovacoes } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa } from '@/test/caixaFalsa'
import { apiDoFeed } from '@/test/comunicadosFalsos'
import { apiDeDocumentos } from '@/test/documentosFalsos'
import { rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import { apiDeEventos } from '@/test/eventosFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { rotasDeSaidas } from '@/test/saidasELancamentosFalso'
import { abrirConvites, apiDaAdministracao } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 12, 10, 0) }))

const LIMPE = 'Para ver tudo, abra “Filtros” e toque em “Limpar filtros”.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

const tocar = async (papel: 'button' | 'tab' | 'radio', name: string) =>
  fireEvent.press(await screen.findByRole(papel, { name }))

const achar = async (texto: string) => expect(await screen.findByText(texto)).toBeOnTheScreen()

const AREAS = ['cobrancas', 'entradas', 'saidas', 'lancamentos', 'recorrencias', 'suspensoes']
const VER = AREAS.map((area) => `ver_${area}`)
const vazia: Responder = () => json(200, [])

async function financeiro(opcao: string, acoes: string[] = []) {
  await abrirApp(
    apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...rotasDeEntradas(),
        ...rotasDeSaidas(),
        'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: [...VER, ...acoes] }),
        'GET /api/v1/financeiro/cobrancas/': () => json(200, { itens: [], tem_mais: false }),
        'GET /api/v1/financeiro/pessoas/': vazia,
        'GET /api/v1/financeiro/recorrencias/': vazia,
        'GET /api/v1/financeiro/suspensoes/': vazia,
      }),
    ),
  )
  await tocar('tab', 'Financeiro')
  await tocar('tab', opcao)
}

async function ir(caminho: string) {
  await screen.findByText(/^Olá/)
  await act(async () => router.push(caminho as Href))
}

describe('no Financeiro, sem filtro', () => {
  it.each([
    [
      'Minhas',
      [],
      'Nenhuma cobrança encontrada.',
      'Você não precisa fazer nada: uma cobrança para você aparece aqui.',
    ],
    [
      'Gestão',
      ['criar_cobranca'],
      'Nenhuma cobrança encontrada.',
      'Toque em “Nova cobrança” para criar a primeira.',
    ],
    ['Gestão', [], 'Nenhuma cobrança encontrada.', 'As cobranças aparecem aqui quando alguém as criar.'],
    [
      'Entradas',
      ['registrar_entrada'],
      'Nenhuma entrada encontrada.',
      'Toque em “Nova entrada” para registrar a primeira.',
    ],
    ['Entradas', [], 'Nenhuma entrada encontrada.', 'As entradas aparecem aqui quando alguém as registrar.'],
    [
      'Saídas',
      ['pedir_gasto'],
      'Nenhuma saída encontrada.',
      'Toque em “Pedir gasto”: depois de aprovado, ele vira uma saída.',
    ],
    [
      'Saídas',
      [],
      'Nenhuma saída encontrada.',
      'Um gasto vira uma saída, e aparece aqui, depois de aprovado.',
    ],
    [
      'Lançamentos',
      [],
      'Nenhum lançamento ainda.',
      'As cobranças, entradas, saídas e estornos aparecem aqui.',
    ],
    [
      'Recorrências',
      [],
      'Nenhuma recorrência encontrada.',
      'Para ver também as inativas, abra “Filtros” e escolha “Todas”.',
    ],
    [
      'Suspensões',
      [],
      'Nenhuma suspensão encontrada.',
      'Para ver também as encerradas, abra “Filtros” e escolha “Todas”.',
    ],
  ])('%s (%j)', async (opcao, acoes, vazio, orientacao) => {
    await financeiro(opcao, acoes)
    await achar(vazio)
    await achar(orientacao)
    expect(screen.queryByText(LIMPE)).toBeNull()
  })

  it('vistas também as inativas, a orientação é criar', async () => {
    await financeiro('Recorrências', ['criar_recorrencia'])
    await tocar('button', 'Filtros')
    await fireEvent.press(await screen.findByTestId('recorrencias-situacao-todas'))

    await achar('Toque em “Nova recorrência” para criar a primeira.')
    expect(screen.queryByText(LIMPE)).toBeNull()
  })

  it('numa fila de Saídas, manda ver as outras, porque limpar os filtros mantém a fila', async () => {
    await financeiro('Saídas')
    await fireEvent.press(await screen.findByTestId('saidas-fila-opcao-envio'))

    await achar('Nada nesta fila agora. Toque em “Todas” para ver as outras saídas.')
  })
})

describe('com filtro, sugere limpar', () => {
  it.each([
    ['Minhas', 'Paga', 'Nenhuma cobrança encontrada.'],
    ['Gestão', 'Paga', 'Nenhuma cobrança encontrada.'],
    ['Entradas', 'Validada', 'Nenhuma entrada encontrada.'],
    ['Saídas', 'Liquidada', 'Nenhuma saída encontrada.'],
    ['Lançamentos', 'Realizado', 'Nenhum lançamento com esses filtros.'],
  ])('%s', async (opcao, filtro, vazio) => {
    await financeiro(opcao)
    await tocar('button', 'Filtros')
    await tocar('radio', filtro)

    await achar(LIMPE)
    await achar(vazio)
  })

  it('Solicitações, com e sem filtro', async () => {
    await abrirAprovacoes(apiDasAprovacoes())
    await achar('O que esperar a sua decisão aparece aqui. As outras solicitações estão em “Todas”.')
    await tocar('tab', 'Todas')
    await achar('Envie uma solicitação de gasto ou de evento, e ela aparece aqui.')
    await tocar('button', 'Filtros')
    await tocar('radio', 'Aprovada')
    await achar(LIMPE)
  })

  it('Usuários', async () => {
    await abrirApp(apiDaAdministracao(['gerenciar_usuarios'], { 'GET /api/v1/acesso/usuarios/': vazia }))
    await ir('/usuarios')
    await tocar('button', 'Filtros')
    await tocar('radio', 'Inativo')
    await achar(LIMPE)
  })
})

it('na busca, sugere outra palavra', async () => {
  await financeiro('Gestão')
  await screen.findByText('Nenhuma cobrança encontrada.')
  await fireEvent.changeText(screen.getByLabelText('Buscar por descrição'), 'Trave')

  await achar('Nada encontrado para “Trave”.')
  await achar('Tente outra palavra, ou limpe a busca e os filtros.')
})

it('Eventos: no mês, em todos e com filtro', async () => {
  await abrirApp(apiDeEventos(['ver_eventos', 'propor_evento']))
  await ir('/eventos')
  await achar('Veja outro mês, ou “Todos os eventos”, que mostra também os que ainda não foram publicados.')
  await tocar('tab', 'Todos os eventos')
  await achar('Toque em “Propor evento” para propor o primeiro.')
  await tocar('button', 'Filtros')
  await tocar('radio', 'Publicado')
  await achar(LIMPE)
})

it('Documentos: sem filtro e com filtro', async () => {
  await abrirApp(apiDeDocumentos(['ver_documentos', 'enviar_documento']))
  await ir('/documentos')
  await achar('Toque em “Enviar documento” para guardar o primeiro.')
  await tocar('button', 'Filtros')
  await tocar('radio', 'Ata')
  await achar(LIMPE)
})

it('Feed: sem filtro e com filtro', async () => {
  await abrirApp(apiDoFeed(['ver_feed']))
  await ir('/feed')
  await achar('Os comunicados aparecem aqui quando alguém os publicar.')
  await tocar('button', 'Filtros')
  await tocar('radio', 'Pauta')
  await achar(LIMPE)
})

it('Avisos: todos e só não lidas', async () => {
  await abrirApp(apiFinanceiroFalsa(rotasBaseFinanceiro(caixaFalsa([]).rotas)))
  await fireEvent.press(await screen.findByRole('tab', { name: /^Avisos/ }))
  await achar('Quando algo do clube envolver você, o aviso aparece aqui.')
  await fireEvent(screen.getByTestId('caixa-so-nao-lidas'), 'valueChange', true)
  await achar('Desligue “Só não lidas” para ver as que você já leu.')
})

it('Convites', async () => {
  await abrirConvites(apiDaAdministracao(['gerenciar_convites']))
  await achar('Toque em “Gerar convite” para chamar alguém.')
})

it('Estornos: sem filtro e por alvo', async () => {
  await abrirApp(
    apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...rotasDeSaidas(),
        'GET /api/v1/financeiro/estornos/': () => json(200, { itens: [], tem_mais: false }),
      }),
    ),
  )
  await ir('/estornos')
  await achar('Um estorno feito numa cobrança, entrada ou saída aparece aqui.')
  await tocar('radio', 'Entrada')
  await achar('Escolha “Todos” para ver os outros estornos.')
})
