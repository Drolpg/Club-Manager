// O estilo do clube no aparelho: a escolha guardada, as cores aplicadas e o que acontece quando ele some.
import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react-native'

import { apiFalsa, erroDaApi, json, semConteudo, sessaoAtual, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { armazenamentoSeguroFalso, guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { CORES_DO_ESTILO, estiloDoClube, idDoEstilo } from '@/test/estilosFalsos'
import { MARCA_DO_CLUBE, marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { criarProvedores } from '@/test/provedores'

import { MARCA_NEUTRA } from './marcaNeutra'
import { useMarca } from './ProvedorDeMarca'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const MARCA = 'GET /api/v1/marca/'
const ID = idDoEstilo(1)
const guardar = (base: string) => guardado.set('cm.tema', `estilo:${ID}:${base}`)
const comEstilos = (...estilos: unknown[]) => marcaDoClube({ estilos })
const semOCampo: Responder = () => json(200, { ...MARCA_DO_CLUBE, estilos: undefined })

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  armazenamentoSeguroFalso.setItemAsync.mockClear()
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function montar(resposta: Responder, semRede = false) {
  const api = apiFalsa({ [MARCA]: resposta })
  if (semRede) api.desligarRede()
  const { Provedores, cliente } = criarProvedores(api)
  const { result } = await renderHook(() => useMarca(), { wrapper: Provedores })
  const reler = () =>
    act(async () => {
      await cliente.refetchQueries({ queryKey: ['marca'] })
    })
  return { api, result, reler }
}
type Montado = Awaited<ReturnType<typeof montar>>
const marcaLida = ({ result }: Montado) =>
  waitFor(() => expect(result.current.nomeDoClube).toBe('Esporte Clube Exemplo'))

describe('escolher um estilo', () => {
  it('vale na hora, com o fundo dele, e fica só neste aparelho', async () => {
    const montado = await montar(comEstilos(estiloDoClube(1)))
    await marcaLida(montado)
    const { result, api } = montado
    expect(result.current.nomeDoTema).toBe('claro')
    expect(result.current.estilo).toBeNull()

    await act(async () => result.current.escolherTema({ id: ID, base: 'escuro' }))

    expect(result.current.estilo?.nome).toBe('Estilo 1')
    expect(result.current.nomeDoTema).toBe('escuro')
    expect(result.current.tema.fundo).toBe(CORES_DO_ESTILO.fundo)
    expect(result.current.marcaNoDestaque).toBe(CORES_DO_ESTILO.noDestaque)
    expect(guardado.get('cm.tema')).toBe(`estilo:${ID}:escuro`)
    expect(api.pedidos).toHaveLength(1)
  })

  it('não muda o nome nem o escudo do clube, nem o tema padrão', async () => {
    const montado = await montar(comEstilos(estiloDoClube(1)))
    await marcaLida(montado)
    const { result } = montado
    const { nomeDoClube, escudoUrl, temaPadrao } = result.current
    await act(async () => result.current.escolherTema({ id: ID, base: 'escuro' }))
    expect(result.current).toMatchObject({ nomeDoClube, escudoUrl, temaPadrao })
  })

  it('volta na abertura seguinte; um tema escolhido depois o substitui', async () => {
    guardar('escuro')
    const { result } = await montar(comEstilos(estiloDoClube(1)))
    await waitFor(() => expect(result.current.estilo?.id).toBe(ID))
    await act(async () => result.current.escolherTema('neutro'))
    expect(result.current.estilo).toBeNull()
    expect(result.current.nomeDoTema).toBe('neutro')
    expect(guardado.get('cm.tema')).toBe('neutro')
  })

  it('o fundo mudado por quem administra vale na leitura e passa a ser o guardado', async () => {
    guardar('escuro')
    const { result } = await montar(comEstilos(estiloDoClube(1, { base: 'claro' })))
    await waitFor(() => expect(result.current.estilo?.id).toBe(ID))
    expect(result.current.nomeDoTema).toBe('claro')
    await waitFor(() => expect(guardado.get('cm.tema')).toBe(`estilo:${ID}:claro`))
  })

  it.each([
    'estilo:',
    `estilo:${ID}`,
    `estilo:${ID}:neutro`,
    `estilo:${ID}:escuro:mais`,
    `estilo:${ID}:escuro\n`,
    'estilo:../../x:escuro',
    `ESTILO:${ID}:escuro`,
  ])('o valor adulterado %j vale como sem escolha', async (valor) => {
    guardado.set('cm.tema', valor)
    const montado = await montar(comEstilos(estiloDoClube(1)))
    await marcaLida(montado)
    expect(montado.result.current.estilo).toBeNull()
    expect(montado.result.current.nomeDoTema).toBe('claro')
    expect(montado.result.current.estiloDesativado).toBeNull()
  })

  it('uma cor fora de #RRGGBB usa a do fundo', async () => {
    guardar('escuro')
    const estranho = estiloDoClube(1, { tokens: { '--fundo': 'url(x)' }, marca_no_destaque: 'red' })
    const { result } = await montar(comEstilos(estranho))
    await waitFor(() => expect(result.current.estilo?.id).toBe(ID))
    expect(result.current.tema.fundo).toBe(MARCA_NEUTRA.temas.escuro['--fundo'])
    expect(result.current.marcaNoDestaque).toBe(MARCA_NEUTRA.temas.escuro['--marca-texto-destaque'])
  })
})

describe('o estilo escolhido não veio', () => {
  it('desativado: vale o fundo dele nas cores do clube, e a escolha só muda com o aviso', async () => {
    guardar('escuro')
    const montado = await montar(comEstilos(estiloDoClube(2)))
    await marcaLida(montado)
    const { result } = montado
    await waitFor(() => expect(result.current.estiloDesativado).toBe('escuro'))
    expect(result.current.nomeDoTema).toBe('escuro')
    expect(result.current.tema.fundo).toBe('#022C22')
    expect(guardado.get('cm.tema')).toBe(`estilo:${ID}:escuro`)
  })

  it('reativado antes do aviso, continua o mesmo', async () => {
    guardar('escuro')
    const { result, api, reler } = await montar(comEstilos())
    await waitFor(() => expect(result.current.estiloDesativado).toBe('escuro'))
    api.rotas[MARCA] = comEstilos(estiloDoClube(1))
    await reler()
    await waitFor(() => expect(result.current.estilo?.id).toBe(ID))
    expect(result.current.estiloDesativado).toBeNull()
  })

  it('sem conexão ao abrir, vale o fundo nas cores embutidas; ao reconectar, o estilo volta', async () => {
    guardar('escuro')
    const { result, api, reler } = await montar(comEstilos(estiloDoClube(1)), true)
    await waitFor(() => expect(result.current.nomeDoTema).toBe('escuro'))
    expect(result.current.tema.fundo).toBe(MARCA_NEUTRA.temas.escuro['--fundo'])
    expect(result.current.estiloDesativado).toBeNull()

    api.ligarRede()
    await reler()
    await waitFor(() => expect(result.current.tema.fundo).toBe(CORES_DO_ESTILO.fundo))
    expect(armazenamentoSeguroFalso.setItemAsync).not.toHaveBeenCalled()
  })

  it('a rede que cai com o app aberto não tira o estilo da tela', async () => {
    guardar('escuro')
    const { result, api, reler } = await montar(comEstilos(estiloDoClube(1)))
    await waitFor(() => expect(result.current.estilo?.id).toBe(ID))
    api.desligarRede()
    await reler()
    expect(api.pedidos).toHaveLength(2)
    expect(result.current.tema.fundo).toBe(CORES_DO_ESTILO.fundo)
    expect(result.current.estiloDesativado).toBeNull()
  })

  it.each<[string, Responder]>([
    ['a leitura falhou', erroDaApi(500, 'INTERNAL_ERROR')],
    ['a API anterior não manda a lista', semOCampo],
    ['a lista não é uma lista', marcaDoClube({ estilos: { a: 1 } })],
  ])('%s: a escolha fica guardada, sem aviso', async (_caso, resposta) => {
    guardar('escuro')
    const { result, api, reler } = await montar(resposta)
    await reler()
    expect(api.pedidos.length).toBeGreaterThan(0)
    await waitFor(() => expect(result.current.nomeDoTema).toBe('escuro'))
    expect(result.current.estiloDesativado).toBeNull()
    expect(guardado.get('cm.tema')).toBe(`estilo:${ID}:escuro`)
  })
})

describe('o aviso de que o estilo foi desativado', () => {
  const AVISO = 'O estilo que você usava foi desativado. Agora vale o tema Escuro.'
  const apiDentro = (resposta: Responder) =>
    apiFalsa({
      [MARCA]: resposta,
      'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
      'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
      'DELETE /api/v1/acesso/app/sessao/': semConteudo,
    })

  it('aparece uma vez na área logada, e o aparelho passa a guardar o fundo', async () => {
    guardado.set('cm.token', 'cma_guardado')
    guardar('escuro')
    const primeira = await abrirApp(apiDentro(comEstilos()))
    expect(await screen.findByText(AVISO)).toBeOnTheScreen()
    expect(screen.getByText('Estilo desativado')).toBeOnTheScreen()
    await waitFor(() => expect(guardado.get('cm.tema')).toBe('escuro'))
    await fireEvent.press(screen.getByRole('button', { name: 'Entendi' }))
    expect(screen.queryByText(AVISO)).toBeNull()
    await primeira.unmount()

    await abrirApp(apiDentro(comEstilos()))
    await screen.findByText(/^Olá/)
    expect(screen.queryByText(AVISO)).toBeNull()
  })

  it('fora da sessão não aparece, e a escolha espera a entrada', async () => {
    guardar('escuro')
    await abrirApp(apiDentro(comEstilos()))
    await screen.findByLabelText('Nome de usuário ou e-mail')
    expect(screen.queryByText(AVISO)).toBeNull()
    expect(guardado.get('cm.tema')).toBe(`estilo:${ID}:escuro`)
  })

  it('com a leitura em falha, não aparece', async () => {
    guardado.set('cm.token', 'cma_guardado')
    guardar('escuro')
    await abrirApp(apiDentro(erroDaApi(500, 'INTERNAL_ERROR')))
    await screen.findByText(/^Olá/)
    expect(screen.queryByText(AVISO)).toBeNull()
    expect(guardado.get('cm.tema')).toBe(`estilo:${ID}:escuro`)
  })
})
