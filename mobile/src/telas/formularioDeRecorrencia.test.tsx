import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'
import { Alert } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { CATEGORIA_PATROCINIO, recorrenciaFalsa } from '@/test/entradasERecorrenciasFalso'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  CHAVE_PIX_PADRAO,
  PESSOA_BRUNO,
  PESSOA_CARLA,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const CRIAR = 'POST /api/v1/financeiro/recorrencias/'
const LISTA = 'GET /api/v1/financeiro/recorrencias/'
const PESSOAS = 'GET /api/v1/financeiro/pessoas/'
const CHAVE_OUTRA = {
  ...CHAVE_PIX_PADRAO,
  id: '0190d000-0000-7000-8000-000000000002',
  chave: 'outra@pix',
  padrao: false,
}
const EXISTENTE = recorrenciaFalsa({
  id: '0190f100-0000-7000-8000-000000000010',
  devedor: PESSOA_CARLA,
  valor: '150.5',
  periodicidade: 'ANUAL',
  dia_vencimento: 15,
  mes_vencimento: 3,
  antecedencia_dias: 7,
  limite_de_inadimplencia: 45,
  acoes: ['editar', 'desativar'],
})
const EDITAR = `POST /api/v1/financeiro/recorrencias/${EXISTENTE.id}/editar/`

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function criarApi(extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () =>
        json(200, { acoes: ['ver_recorrencias', 'criar_recorrencia'] }),
      [PESSOAS]: () => json(200, [PESSOA_BRUNO, PESSOA_CARLA]),
      'GET /api/v1/financeiro/categorias/': () => json(200, [CATEGORIA_MENSALIDADE, CATEGORIA_PATROCINIO]),
      'GET /api/v1/financeiro/chaves-pix/': () => json(200, [CHAVE_PIX_PADRAO, CHAVE_OUTRA]),
      [LISTA]: () => json(200, [EXISTENTE]),
      [CRIAR]: () => json(201, recorrenciaFalsa()),
      [EDITAR]: () => json(200, EXISTENTE),
      ...extras,
    }),
  )
}

async function abrirEm(falsa: ReturnType<typeof apiFinanceiroFalsa>, caminho: Href) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(caminho))
}

async function preencherNova() {
  await fireEvent.press(await screen.findByRole('radio', { name: PESSOA_BRUNO.nome }))
  await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_PATROCINIO.nome }))
  await fireEvent.changeText(screen.getByLabelText('Descrição'), 'Patrocínio mensal')
  await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '1.500,00')
  await fireEvent.changeText(screen.getByLabelText('Dia do vencimento'), '10')
}

describe('nova recorrência (RF-050)', () => {
  it('envia os campos no formato da API, com a chave padrão e sem mês fora da anual', async () => {
    const falsa = criarApi()
    await abrirEm(falsa, '/recorrencia/nova')
    expect(await screen.findByRole('header', { name: 'Nova recorrência' })).toBeOnTheScreen()
    expect(screen.getByLabelText('Antecedência (dias)').props.value).toBe('5')
    expect(screen.getByLabelText('Limite de inadimplência (dias)').props.value).toBe('30')
    expect(screen.queryByLabelText('Mês do vencimento')).toBeNull()
    expect(falsa.pedidos.find((p) => p.rota === PESSOAS)?.parametros.get('finalidade')).toBe('devedor')

    await preencherNova()
    await fireEvent.press(screen.getByRole('button', { name: 'Criar recorrência' }))

    expect(await screen.findByText('Recorrência criada.')).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === CRIAR)?.corpo).toEqual({
      devedor_id: PESSOA_BRUNO.id,
      categoria_id: CATEGORIA_PATROCINIO.id,
      descricao: 'Patrocínio mensal',
      valor: '1500.00',
      periodicidade: 'MENSAL',
      dia_vencimento: 10,
      mes_vencimento: null,
      antecedencia_dias: 5,
      limite_de_inadimplencia: 30,
      chave_pix_id: null,
      a_partir_de: null,
    })
    expect(screen.getByLabelText('Descrição').props.value).toBe('')
    expect(screen.getByLabelText('Valor (R$)').props.value).toBe('')
  })

  it('na anual pede o mês e envia a chave escolhida e a data de início', async () => {
    const falsa = criarApi()
    await abrirEm(falsa, '/recorrencia/nova')
    await preencherNova()
    await fireEvent.press(screen.getByRole('radio', { name: 'Anual' }))
    await fireEvent.changeText(await screen.findByLabelText('Mês do vencimento'), '3')
    await fireEvent.press(screen.getByRole('radio', { name: /outra@pix/ }))
    await fireEvent.changeText(screen.getByLabelText('A partir de (opcional)'), '01/01/2027')
    await fireEvent.changeText(screen.getByLabelText('Antecedência (dias)'), '7')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar recorrência' }))

    await screen.findByText('Recorrência criada.')
    expect(falsa.pedidos.find((p) => p.rota === CRIAR)?.corpo).toMatchObject({
      periodicidade: 'ANUAL',
      mes_vencimento: 3,
      antecedencia_dias: 7,
      chave_pix_id: CHAVE_OUTRA.id,
      a_partir_de: '2027-01-01',
    })
  })

  it('na semanal, o dia é escolhido pelo nome e vai à API como o número dela', async () => {
    const falsa = criarApi()
    await abrirEm(falsa, '/recorrencia/nova')
    await preencherNova()
    await fireEvent.press(screen.getByRole('radio', { name: 'Semanal' }))
    // O dia 10 do mês não vale como dia da semana: a escolha recomeça.
    await fireEvent.press(
      screen.getByRole('button', { name: 'Dia do vencimento, Escolha o dia da semana' }),
    )
    const dias = screen.getAllByRole('radio', { name: /-feira$|^sábado$|^domingo$/ })
    expect(dias.map((dia) => dia.props.accessibilityLabel)).toEqual([
      'segunda-feira',
      'terça-feira',
      'quarta-feira',
      'quinta-feira',
      'sexta-feira',
      'sábado',
      'domingo',
    ])
    await fireEvent.press(screen.getByRole('radio', { name: 'sexta-feira' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Criar recorrência' }))

    await screen.findByText('Recorrência criada.')
    expect(falsa.pedidos.find((p) => p.rota === CRIAR)?.corpo).toMatchObject({
      periodicidade: 'SEMANAL',
      dia_vencimento: 5,
      mes_vencimento: null,
    })
  })

  it('de volta à mensal, o dia da semana não vira dia do mês', async () => {
    await abrirEm(criarApi(), '/recorrencia/nova')
    await fireEvent.press(await screen.findByRole('radio', { name: 'Semanal' }))
    await fireEvent.press(screen.getByRole('button', { name: /^Dia do vencimento, / }))
    await fireEvent.press(screen.getByRole('radio', { name: 'domingo' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Mensal' }))
    expect(screen.getByLabelText('Dia do vencimento').props.value).toBe('')
  })

  it('mostra os erros da API nos campos e mantém o digitado', async () => {
    await abrirEm(
      criarApi({
        [CRIAR]: erroDaApi(400, 'VALIDATION_ERROR', 'Dados inválidos.', {
          dia_vencimento: ['Dia inválido para a periodicidade.'],
        }),
      }),
      '/recorrencia/nova',
    )
    await preencherNova()
    await fireEvent.press(screen.getByRole('button', { name: 'Criar recorrência' }))

    expect(await screen.findByText('Dia inválido para a periodicidade.')).toBeOnTheScreen()
    expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Descrição').props.value).toBe('Patrocínio mensal')
  })

  it('Voltar só descarta depois de perguntar, sem alerta do sistema', async () => {
    const alerta = jest.spyOn(Alert, 'alert')
    await abrirEm(criarApi(), '/recorrencia/nova')
    await preencherNova()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    expect(alerta).not.toHaveBeenCalled()
  })
})

describe('editar recorrência (RF-050)', () => {
  it('carrega pela lista completa, mostra pessoa e periodicidade em leitura e o valor', async () => {
    const falsa = criarApi()
    await abrirEm(falsa, `/recorrencia/${EXISTENTE.id}/editar`)

    expect(await screen.findByRole('header', { name: 'Editar recorrência' })).toBeOnTheScreen()
    expect(falsa.pedidos.filter((p) => p.rota === LISTA).at(-1)?.parametros.get('todas')).toBe('true')
    expect(await screen.findByText(PESSOA_CARLA.nome)).toBeOnTheScreen()
    expect(screen.getByText('Anual')).toBeOnTheScreen()
    expect(screen.queryByRole('radio', { name: PESSOA_BRUNO.nome })).toBeNull()
    expect(screen.queryByRole('radio', { name: 'Mensal' })).toBeNull()
    expect(screen.getByLabelText('Valor (R$)').props.value).toBe('150,50')
    expect(screen.getByLabelText('Dia do vencimento').props.value).toBe('15')
    expect(screen.getByLabelText('Mês do vencimento').props.value).toBe('3')
    expect(screen.getByLabelText('Antecedência (dias)').props.value).toBe('7')
    expect(screen.getByLabelText('Limite de inadimplência (dias)').props.value).toBe('45')
    expect(screen.queryByLabelText('A partir de (opcional)')).toBeNull()
    expect(falsa.pedidos.some((p) => p.rota === PESSOAS)).toBe(false)
  })

  it('envia só os campos editáveis e continua na tela com o aviso', async () => {
    const falsa = criarApi()
    await abrirEm(falsa, `/recorrencia/${EXISTENTE.id}/editar`)
    await fireEvent.changeText(await screen.findByLabelText('Valor (R$)'), '175,00')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByText('Pronto: a recorrência foi atualizada.')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Editar recorrência' })).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === EDITAR)?.corpo).toEqual({
      categoria_id: EXISTENTE.categoria_id,
      descricao: EXISTENTE.descricao,
      valor: '175.00',
      dia_vencimento: 15,
      mes_vencimento: 3,
      antecedencia_dias: 7,
      limite_de_inadimplencia: 45,
      chave_pix_id: EXISTENTE.chave_pix_id,
    })
    await waitFor(() => expect(falsa.pedidos.filter((p) => p.rota === LISTA).length).toBeGreaterThan(1))
  })

  it('a semanal abre com o dia da semana salvo', async () => {
    const semanal = { ...EXISTENTE, periodicidade: 'SEMANAL', dia_vencimento: 7, mes_vencimento: null }
    await abrirEm(criarApi({ [LISTA]: () => json(200, [semanal]) }), `/recorrencia/${EXISTENTE.id}/editar`)
    expect(await screen.findByRole('button', { name: 'Dia do vencimento, domingo' })).toBeOnTheScreen()
  })

  it('sem o item na lista mostra Não encontrado. e não mostra o formulário', async () => {
    await abrirEm(criarApi({ [LISTA]: () => json(200, []) }), `/recorrencia/${EXISTENTE.id}/editar`)

    expect(await screen.findByText(/^Não encontrado\. Volte/)).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Salvar alterações' })).toBeNull()
  })

  it('com a lista recusada mostra o texto da API', async () => {
    await abrirEm(
      criarApi({ [LISTA]: erroDaApi(403, 'PERMISSION_DENIED') }),
      `/recorrencia/${EXISTENTE.id}/editar`,
    )

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Salvar alterações' })).toBeNull()
  })
})
