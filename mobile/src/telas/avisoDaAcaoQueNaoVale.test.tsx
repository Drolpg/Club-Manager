// O pedido muda de situação com o formulário aberto: o formulário some, e a pessoa, que estava no fim dele,
// precisa ler e ouvir o motivo sem procurar (RNF-21). O histórico acompanha a situação nova (RF-043).
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { AccessibilityInfo, ScrollView } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import {
  abrirDetalhe,
  apiDoDetalhe,
  comando,
  detalhe,
  DETALHE,
  HISTORICO,
  MOTIVOS,
  pedidosDe,
  PESSOA_SOLICITANTE,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const MOTIVO = { id: '0190a0b0-0000-7000-8000-0000000000e1', texto: 'Dentro do orçamento' }
const NAO_VALE_MAIS =
  'Este pedido mudou depois que você o abriu, e esta ação não vale mais. Veja a situação atual.'
const CANCELAMENTO = {
  acao: 'SOLICITACAO_CANCELADA',
  ator: PESSOA_SOLICITANTE,
  justificativa: '',
  criado_em: '2026-12-02T13:00:00Z',
}

let rolar: jest.SpyInstance
let anunciar: jest.SpyInstance

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  // O preset do React Native já troca as duas funções, e as chamadas passariam de um teste para o outro.
  rolar = jest.spyOn(ScrollView.prototype, 'scrollTo').mockClear()
  anunciar = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
})

afterEach(() => {
  jest.restoreAllMocks()
})

const anuncios = () => anunciar.mock.calls.filter(([texto]) => texto === NAO_VALE_MAIS)

// O aparelho falso não mede nada: o teste conta à tela onde ficou o bloco que começa pelo aviso.
async function medirOBlocoDoAviso(y: number) {
  await fireEvent(screen.getByText(NAO_VALE_MAIS), 'layout', {
    nativeEvent: { layout: { x: 0, y, width: 300, height: 60 } },
  })
}

async function abrirEConfirmar(acoesQueSobram: string[]) {
  const falsa = apiDoDetalhe(
    { acoes: ['aprovar', 'recusar'] },
    {
      [MOTIVOS]: () => json(200, [MOTIVO]),
      [comando('aprovar')]: erroDaApi(422, 'NAO_ESTA_EM_ANALISE', 'Não está em análise.'),
    },
  )
  await abrirDetalhe(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Aprovar' }))
  const formulario = within(screen.getByTestId('formulario-da-acao'))
  await fireEvent.press(await formulario.findByRole('radio', { name: MOTIVO.texto }))
  expect(anuncios()).toHaveLength(0)
  falsa.rotas[DETALHE] = () => json(200, detalhe({ situacao: 'CANCELADA', acoes: acoesQueSobram }))
  falsa.rotas[HISTORICO] = () => json(200, [CANCELAMENTO])
  await fireEvent.press(formulario.getByRole('button', { name: 'Confirmar' }))
  await screen.findByText(NAO_VALE_MAIS)
  return falsa
}

describe('a ação deixa de valer com o formulário aberto', () => {
  it.each([
    ['nenhuma ação', []],
    ['outra ação', ['cancelar']],
  ])('sobrando %s, a tela rola até o aviso e o leitor de tela o anuncia uma vez', async (_caso, acoes) => {
    await abrirEConfirmar(acoes)

    await medirOBlocoDoAviso(420)

    expect(rolar).toHaveBeenCalledTimes(1)
    expect(rolar).toHaveBeenCalledWith(expect.objectContaining({ y: 420 }))
    expect(anuncios()).toHaveLength(1)

    // Outra medida, como a de girar o aparelho, não tira a pessoa de onde ela está.
    await medirOBlocoDoAviso(500)
    await act(async () => void (await jest.advanceTimersByTimeAsync(1000)))
    expect(rolar).toHaveBeenCalledTimes(1)
    expect(anuncios()).toHaveLength(1)
  })

  it('o histórico é buscado junto com o detalhe e mostra o que aconteceu', async () => {
    const falsa = await abrirEConfirmar([])

    await waitFor(() => expect(pedidosDe(falsa, HISTORICO)).toHaveLength(2))
    const historico = within(screen.getByTestId('historico'))
    expect(await historico.findByText('Cancelada')).toBeOnTheScreen()
    expect(historico.getByText(/^Bruno Solicitante · /)).toBeOnTheScreen()
  })
})
