import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { arquivosEnvioEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { entradaFalsa, rotasDoDetalheDaEntrada, type EntradaFalsa } from '@/test/entradasERecorrenciasFalso'
import {
  apiFinanceiroFalsa,
  PESSOA_BRUNO,
  PESSOA_CARLA,
  registroDoHistorico,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

const ID = '0190f000-0000-7000-8000-000000000101'
const DETALHE = `GET /api/v1/financeiro/entradas/${ID}/`
const HISTORICO = `GET /api/v1/financeiro/entradas/${ID}/historico/`
const COMPROVANTE = `GET /api/v1/financeiro/entradas/${ID}/comprovante/`

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirDetalhe(entrada: EntradaFalsa, extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({ ...rotasDoDetalheDaEntrada(entrada), ...extras }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/entrada/${ID}`))
  return falsa
}

describe('detalhe da entrada (RF-071, RF-164)', () => {
  it('mostra os campos, quem registrou e quem decidiu, sem comprovante quando indisponível', async () => {
    await abrirDetalhe(
      entradaFalsa({
        id: ID,
        situacao: 'VALIDADA',
        decidido_por: PESSOA_CARLA,
        decidido_em: '2026-12-06T15:30:00Z',
        motivo_texto: 'Conferido no extrato',
        decisao_texto: 'Valor confere.',
      }),
    )

    const detalhe = await screen.findByTestId('detalhe-da-entrada')
    expect(screen.getByRole('header', { name: 'Entrada' })).toBeOnTheScreen()
    expect(within(detalhe).getByText('Validada')).toBeOnTheScreen()
    expect(within(detalhe).getByText('Rifa de Natal')).toBeOnTheScreen()
    expect(within(detalhe).getByText('Mensalidade')).toBeOnTheScreen()
    expect(within(detalhe).getByText('R$ 1.500,00')).toBeOnTheScreen()
    expect(within(detalhe).getByText('05/12/2026')).toBeOnTheScreen()
    expect(within(detalhe).getByText('Planilha da rifa conferida.')).toBeOnTheScreen()
    expect(within(detalhe).getByText('Registrada por')).toBeOnTheScreen()
    expect(within(detalhe).getByText(new RegExp(`^${PESSOA_BRUNO.nome}`))).toBeOnTheScreen()
    expect(within(detalhe).getByText('Decidida por')).toBeOnTheScreen()
    expect(within(detalhe).getByText(new RegExp(`^${PESSOA_CARLA.nome}`))).toBeOnTheScreen()
    expect(within(detalhe).getByText('Motivo: Conferido no extrato')).toBeOnTheScreen()
    expect(within(detalhe).getByText('Valor confere.')).toBeOnTheScreen()
    expect(within(detalhe).queryByText('Devolução vinculada a uma saída')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Abrir comprovante/ })).toBeNull()
    expect(screen.queryByTestId('acoes-da-entrada')).toBeNull()
    expect(screen.queryByTestId('estorno-da-entrada')).toBeNull()
  })

  it('na devolução, mostra o título próprio e a indicação sem link; sem evidência, um traço', async () => {
    await abrirDetalhe(
      entradaFalsa({
        id: ID,
        tipo: 'DEVOLUCAO',
        saida_id: '0190f000-0000-7000-8000-0000000000ff',
        evidencia_texto: '',
      }),
    )

    expect(await screen.findByRole('header', { name: 'Entrada: devolução' })).toBeOnTheScreen()
    const aviso = screen.getByText('Devolução vinculada a uma saída')
    expect(aviso.props.accessibilityRole).not.toBe('link')
    expect(aviso.props.onPress).toBeUndefined()
    expect(within(screen.getByTestId('detalhe-da-entrada')).getByText('—')).toBeOnTheScreen()
    expect(screen.queryByTestId('decisao-da-entrada')).toBeNull()
  })

  it('abre o comprovante pela rota autenticada no cache privado, com o nome do arquivo', async () => {
    const bytes = new Uint8Array([37, 80, 68, 70]).buffer
    const falsa = await abrirDetalhe(
      entradaFalsa({ id: ID, comprovante_disponivel: true, comprovante_nome: 'pix.pdf' }),
      { [COMPROVANTE]: () => new Response(bytes, { headers: { 'Content-Type': 'application/pdf' } }) },
    )

    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir comprovante (pix.pdf)' }))
    await waitFor(() => expect(arquivosEnvioEstado.visualizados).toHaveLength(1))
    expect(arquivosEnvioEstado.visualizados[0]).toMatch(/^file:\/\/\/cache\/anexos\//)
    expect(falsa.pedidos.find((p) => p.rota === COMPROVANTE)?.autorizacao).toBe('Bearer cma_guardado')
  })

  it('sem nome de arquivo, o botão diz Abrir comprovante e avisa quando não há visualizador', async () => {
    arquivosEnvioEstado.podeVisualizar = false
    await abrirDetalhe(entradaFalsa({ id: ID, comprovante_disponivel: true, comprovante_nome: '' }), {
      [COMPROVANTE]: () =>
        new Response(new Uint8Array([1]).buffer, { headers: { 'Content-Type': 'image/png' } }),
    })

    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir comprovante' }))
    expect(await screen.findByText('Nenhum app deste aparelho abre este arquivo.')).toBeOnTheScreen()
  })

  it('mostra o bloco do estorno quando a API o devolve', async () => {
    await abrirDetalhe(
      entradaFalsa({
        id: ID,
        situacao: 'ESTORNADA',
        estorno: {
          id: '0190f000-0000-7000-8000-0000000000e1',
          valor: '1500.00',
          motivo_texto: 'Lançamento em duplicidade',
          justificativa: 'A rifa foi lançada duas vezes.',
          registrado_por: PESSOA_CARLA,
          registrado_em: '2026-12-08T09:00:00Z',
        },
      }),
    )

    const estorno = await screen.findByTestId('estorno-da-entrada')
    expect(within(estorno).getByText('Estorno')).toBeOnTheScreen()
    expect(within(estorno).getByText('R$ 1.500,00')).toBeOnTheScreen()
    expect(within(estorno).getByText('Motivo: Lançamento em duplicidade')).toBeOnTheScreen()
    expect(within(estorno).getByText('A rifa foi lançada duas vezes.')).toBeOnTheScreen()
    expect(within(estorno).getByText(new RegExp(`^Por ${PESSOA_CARLA.nome}`))).toBeOnTheScreen()
  })

  it('mostra os botões de ações exatamente na ordem devolvida pela API', async () => {
    await abrirDetalhe(entradaFalsa({ id: ID, acoes: ['rejeitar', 'validar'] }))

    const secao = await screen.findByTestId('acoes-da-entrada')
    const botoes = within(secao)
      .getAllByRole('button')
      .map((botao) => botao.props.accessibilityLabel)
    expect(botoes).toEqual(['Rejeitar entrada', 'Validar entrada'])
  })

  it('mostra o histórico do mais recente para o mais antigo, com Sistema para ator nulo', async () => {
    const entrada = entradaFalsa({ id: ID })
    await abrirDetalhe(entrada, {
      [HISTORICO]: () =>
        json(200, [
          registroDoHistorico({
            acao: 'ENTRADA_REGISTRADA',
            ator: PESSOA_BRUNO,
            criado_em: '2026-12-05T10:00:00Z',
          }),
          registroDoHistorico({
            acao: 'ENTRADA_VALIDADA',
            ator: PESSOA_CARLA,
            criado_em: '2026-12-06T10:00:00Z',
          }),
          registroDoHistorico({ acao: 'ENTRADA_ESTORNADA', ator: null, criado_em: '2026-12-07T10:00:00Z' }),
        ]),
    })

    await screen.findByText('Entrada estornada — Sistema')
    const textos = within(screen.getByTestId('historico-da-entrada'))
      .getAllByText(/ — /)
      .map((item) => String(item.props.children))
    expect(textos).toEqual([
      'Entrada estornada — Sistema',
      'Entrada validada — Carla Secretaria',
      'Entrada registrada — Bruno Tesoureiro',
    ])
  })

  it.each([
    [404, 'NOT_FOUND', 'Não encontrado.'],
    [403, 'PERMISSION_DENIED', 'Você não tem permissão para fazer isso.'],
  ])('em erro %i (%s) mostra só a mensagem da API', async (status, codigo, texto) => {
    const falsa = await abrirDetalhe(entradaFalsa({ id: ID }), { [DETALHE]: erroDaApi(status, codigo) })

    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Entrada' })).toBeOnTheScreen()
    expect(screen.queryByTestId('detalhe-da-entrada')).toBeNull()
    if (status === 403) {
      await waitFor(() =>
        expect(
          falsa.pedidos.filter((p) => p.rota === 'GET /api/v1/financeiro/acoes/').length,
        ).toBeGreaterThan(1),
      )
    }
  })

  it('puxar para atualizar consulta de novo o detalhe e o histórico', async () => {
    const falsa = await abrirDetalhe(entradaFalsa({ id: ID }))
    await screen.findByTestId('detalhe-da-entrada')
    const contar = (rota: string) => falsa.pedidos.filter((p) => p.rota === rota).length
    const [detalhe, historico] = [contar(DETALHE), contar(HISTORICO)]

    await act(async () => {
      screen.getByTestId('detalhe-da-entrada').props.refreshControl.props.onRefresh()
    })
    await waitFor(() => expect(contar(DETALHE)).toBeGreaterThan(detalhe))
    expect(contar(HISTORICO)).toBeGreaterThan(historico)
  })

  it('Voltar retorna à tela de onde o detalhe foi aberto', async () => {
    await abrirDetalhe(entradaFalsa({ id: ID }))
    await screen.findByTestId('detalhe-da-entrada')
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    expect(screen.queryByTestId('detalhe-da-entrada')).toBeNull()
  })
})
