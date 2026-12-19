import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirRelatorios,
  apiDosRelatorios,
  escolher,
  MEUS_DADOS,
  naFila,
  PEDIR,
  TIPOS,
} from '@/test/relatoriosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const aceito: Responder = () => json(202, naFila(1))
const AVISO = 'Pedido na fila. Você recebe um aviso quando o arquivo ficar pronto.'

async function digitar(rotulo: string, valor: string) {
  await fireEvent.changeText(screen.getByLabelText(rotulo), valor)
}

async function pedir() {
  await fireEvent.press(screen.getByRole('button', { name: 'Pedir' }))
}

function enviados(api: ReturnType<typeof apiDosRelatorios>) {
  return api.pedidos.filter((pedido) => pedido.rota === PEDIR).map((pedido) => pedido.corpo)
}

describe('pedir um relatório (RF-168, RF-105)', () => {
  it('mostra os tipos da API na ordem dela e os formatos do primeiro, já escolhidos', async () => {
    await abrirRelatorios(apiDosRelatorios())
    await screen.findByRole('radio', { name: 'Extrato' })

    const radios = screen.getAllByRole('radio').map((radio) => radio.props.accessibilityLabel)
    expect(radios).toEqual(['Extrato', 'Prestação de contas', 'Fluxo de caixa', 'Meus dados', 'PDF', 'CSV'])
    expect(screen.getByRole('radio', { name: 'Extrato' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'PDF' })).toBeChecked()
    expect(screen.getByText('O arquivo fica disponível por 7 dias depois de pronto.')).toBeOnTheScreen()
  })

  it('quem só recebe "Meus dados" vê só ele', async () => {
    await abrirRelatorios(apiDosRelatorios({ [TIPOS]: () => json(200, [MEUS_DADOS]) }))
    await screen.findByRole('radio', { name: 'Meus dados' })

    const radios = screen.getAllByRole('radio').map((radio) => radio.props.accessibilityLabel)
    expect(radios).toEqual(['Meus dados', 'CSV'])
    expect(screen.queryByLabelText('Mês (mm/aaaa)')).toBeNull()
  })

  it('trocar o tipo limpa os campos e volta ao primeiro formato', async () => {
    await abrirRelatorios(apiDosRelatorios())
    await escolher('CSV')
    await digitar('Mês (mm/aaaa)', '11/2026')

    await escolher('Prestação de contas')

    expect(screen.getByLabelText('Mês (mm/aaaa)').props.value).toBe('')
    expect(screen.getByRole('radio', { name: 'PDF' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Só pendentes' })).not.toBeChecked()
  })

  it('período com o mês preenchido envia só o mês', async () => {
    const api = apiDosRelatorios({ [PEDIR]: aceito })
    await abrirRelatorios(api)
    await escolher('CSV')
    await digitar('Mês (mm/aaaa)', '11/2026')
    await digitar('De (dd/mm/aaaa)', '01/11/2026')
    await pedir()

    expect(await screen.findByText(AVISO)).toBeOnTheScreen()
    expect(enviados(api)).toEqual([{ tipo: 'EXTRATO', formato: 'CSV', parametros: { mes: '2026-11' } }])
  })

  it('período sem o mês envia de e até, com "Só pendentes"', async () => {
    const api = apiDosRelatorios({ [PEDIR]: aceito })
    await abrirRelatorios(api)
    await escolher('Prestação de contas')
    await digitar('De (dd/mm/aaaa)', '01/11/2026')
    await digitar('Até (dd/mm/aaaa)', '30/11/2026')
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Só pendentes' }))
    await pedir()

    await screen.findByText(AVISO)
    expect(enviados(api)).toEqual([
      {
        tipo: 'PRESTACAO',
        formato: 'PDF',
        parametros: { de: '2026-11-01', ate: '2026-11-30', so_pendentes: true },
      },
    ])
  })

  it('meses envia de e até em aaaa-mm', async () => {
    const api = apiDosRelatorios({ [PEDIR]: aceito })
    await abrirRelatorios(api)
    await escolher('Fluxo de caixa')
    await digitar('Do mês (mm/aaaa)', '10/2026')
    await digitar('Até o mês (mm/aaaa)', '12/2026')
    await pedir()

    await screen.findByText(AVISO)
    expect(enviados(api)).toEqual([
      { tipo: 'FLUXO_DE_CAIXA', formato: 'PDF', parametros: { de: '2026-10', ate: '2026-12' } },
    ])
  })

  it('sem parâmetros envia um objeto vazio', async () => {
    const api = apiDosRelatorios({ [PEDIR]: aceito })
    await abrirRelatorios(api)
    await escolher('Meus dados')
    await pedir()

    await screen.findByText(AVISO)
    expect(enviados(api)).toEqual([{ tipo: 'MEUS_DADOS', formato: 'CSV', parametros: {} }])
  })

  it('o texto fora do formato segue como digitado e o erro aparece no campo apontado', async () => {
    const api = apiDosRelatorios({
      [PEDIR]: erroDaApi(400, 'VALIDATION_ERROR', 'inválido', { mes: ['Use um mês no formato AAAA-MM.'] }),
    })
    await abrirRelatorios(api)
    await screen.findByRole('radio', { name: 'Extrato' })
    await digitar('Mês (mm/aaaa)', 'novembro')
    await pedir()

    expect(await screen.findByText('Use um mês no formato AAAA-MM.')).toBeOnTheScreen()
    expect(enviados(api)).toEqual([{ tipo: 'EXTRATO', formato: 'PDF', parametros: { mes: 'novembro' } }])
    expect(screen.queryByText(AVISO)).toBeNull()
  })

  it('"Pedir" fica bloqueado enquanto o envio não responde', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const api = apiDosRelatorios({
      [PEDIR]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await abrirRelatorios(api)
    await screen.findByRole('radio', { name: 'Extrato' })
    await pedir()

    await waitFor(() => expect(screen.getByRole('button', { name: 'Pedir' })).toBeDisabled())
    await pedir()
    expect(enviados(api)).toHaveLength(1)

    responder(json(202, naFila(1)))
    await screen.findByText(AVISO)
    expect(screen.getByRole('button', { name: 'Pedir' })).not.toBeDisabled()
  })

  it('no limite de três mostra o texto do código e mantém os campos', async () => {
    const api = apiDosRelatorios({ [PEDIR]: erroDaApi(409, 'PEDIDOS_EM_ANDAMENTO') })
    await abrirRelatorios(api)
    await screen.findByRole('radio', { name: 'Extrato' })
    await digitar('Mês (mm/aaaa)', '11/2026')
    await pedir()

    expect(await screen.findByText(/^Você já tem três relatórios/)).toBeOnTheScreen()
    expect(screen.getByLabelText('Mês (mm/aaaa)').props.value).toBe('11/2026')
  })

  it('outro erro ao pedir mostra a mensagem da API', async () => {
    const api = apiDosRelatorios({ [PEDIR]: erroDaApi(500, 'ERRO', 'Falhou por aqui.') })
    await abrirRelatorios(api)
    await screen.findByRole('radio', { name: 'Extrato' })
    await pedir()

    expect(await screen.findByText('Falhou por aqui.')).toBeOnTheScreen()
  })

  it('uma forma desconhecida não mostra campos nem "Pedir"', async () => {
    const novo = { codigo: 'NOVO', nome: 'Novo', formatos: ['PDF'], parametros: 'OUTRO' }
    await abrirRelatorios(apiDosRelatorios({ [TIPOS]: () => json(200, [novo]) }))

    expect(await screen.findByText('Este relatório ainda não pode ser pedido pelo app.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Pedir' })).toBeNull()
    expect(screen.queryByLabelText('Mês (mm/aaaa)')).toBeNull()
  })

  it('falha ao carregar os tipos mostra a mensagem e "Tentar de novo"', async () => {
    const api = apiDosRelatorios({ [TIPOS]: erroDaApi(500, 'ERRO', 'Sem tipos agora.') })
    await abrirRelatorios(api)
    expect(await screen.findByText('Sem tipos agora.')).toBeOnTheScreen()

    api.rotas[TIPOS] = () => json(200, [MEUS_DADOS])
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByRole('radio', { name: 'Meus dados' })).toBeOnTheScreen()
  })
})
