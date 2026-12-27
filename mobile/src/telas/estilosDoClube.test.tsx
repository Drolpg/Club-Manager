// "Estilos do clube" (RF-187 a RF-193): criar, ver a prévia, editar, desativar e reativar.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Alert, StyleSheet, type AlertButton } from 'react-native'

import { MARCA_NEUTRA } from '@/marca/marcaNeutra'
import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  abrirEstilos,
  apiDosEstilos,
  CORES_DO_ESTILO,
  CRIAR_ESTILO,
  estiloDaGestao,
  estiloDoClube,
  ESTILOS,
  idDoEstilo,
  PREVIA,
  previaDoEstilo,
  rotaDoEstilo,
} from '@/test/estilosFalsos'
import {
  abrirMarca,
  apiDaMarca,
  HISTORICO_DA_MARCA,
  MARCA,
  marcaVigente,
  registroDaMarca,
} from '@/test/marcaGestaoFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { pedidosDeConfirmacao } from '@/test/protecaoFalsa'
import { definirRede } from '@/test/redeFalsa'
import { quantos } from '@/test/usuariosFalsos'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
  mockEscala = 1
})

afterEach(() => {
  definirRede(true)
  jest.restoreAllMocks()
})

type Api = ReturnType<typeof apiDosEstilos>

const LIMITE = 'Já há dois estilos em uso. Desative um para criar ou reativar outro.'
const PREVIA_DO_INICIO = 'Prévia do Início, com dados de exemplo'
const ATRASADO = 'Esta cor é parecida com a de "atrasado". Você pode usar, mas ela pode confundir.'

const nome = () => screen.getByLabelText('Nome')
const cor = () => screen.getByLabelText('Cor principal')
const botao = (name: string) => screen.getByRole('button', { name })
const linha = (numero: number) => within(screen.getByTestId(`estilo-${idDoEstilo(numero)}`))
const naLinha = (numero: number, name: string) => linha(numero).getByRole('button', { name })
const previa = () => screen.getByTestId('previa-do-estilo', { includeHiddenElements: true })
const corpoDe = (api: Api, rota: string) => api.pedidos.find((pedido) => pedido.rota === rota)?.corpo
const corDoFundo = (elemento: { props: { style?: unknown } }) =>
  (StyleSheet.flatten(elemento.props.style as never) as { backgroundColor?: string }).backgroundColor

/** A cor e o fundo pedidos em cada prévia, na ordem. */
function anotarPrevias(responder: (cor: string) => Response | Promise<Response>) {
  const pedidas: string[] = []
  const rota: Responder = (pedido) => {
    const { searchParams } = new URL(pedido.url)
    pedidas.push(`${searchParams.get('base')} ${searchParams.get('cor')}`)
    return responder(String(searchParams.get('cor')))
  }
  return { pedidas, rota }
}

describe('a entrada e a lista', () => {
  it('abre de "Marca", com quantos estão em uso, os ativos e os desativados', async () => {
    const api = apiDosEstilos([
      estiloDaGestao(1, { nome: '<b>Centenário</b>' }),
      estiloDaGestao(2, { nome: 'Verão', base: 'claro', ativo: false }),
    ])
    await abrirMarca(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir estilos do clube' }))
    expect(await screen.findByRole('header', { name: 'Estilos do clube' })).toBeOnTheScreen()

    expect(await screen.findByText(/^1 de 2 em uso\./)).toBeOnTheScreen()
    // Um nome com marcação aparece como foi escrito.
    expect(linha(1).getByText('<b>Centenário</b>')).toBeOnTheScreen()
    expect(linha(1).getByText('Fundo escuro')).toBeOnTheScreen()
    expect(linha(1).getByText('Ativo')).toBeOnTheScreen()
    expect(linha(2).getByText('Desativado')).toBeOnTheScreen()
    expect(linha(2).queryByRole('button', { name: 'Desativar' })).toBeNull()
    expect(linha(1).queryByRole('button', { name: 'Reativar' })).toBeNull()
    // O leitor de tela diz de qual estilo é cada botão.
    expect(naLinha(2, 'Reativar').props.accessibilityValue).toEqual({ text: 'Verão' })
  })

  it('sem permissão, só a recusa aparece', async () => {
    await abrirEstilos(apiDosEstilos([], { [ESTILOS]: erroDaApi(403, 'PERMISSION_DENIED') }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Nome')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Salvar estilo' })).toBeNull()
  })

  it('com dois em uso, o formulário não abre, reativar não vale e a tela diz o que fazer', async () => {
    await abrirEstilos(
      apiDosEstilos([estiloDaGestao(1), estiloDaGestao(2), estiloDaGestao(3, { ativo: false })]),
    )
    expect(await screen.findByText(/^2 de 2 em uso\./)).toBeOnTheScreen()
    expect(screen.getByText(LIMITE)).toBeOnTheScreen()
    expect(screen.queryByLabelText('Nome')).toBeNull()
    expect(naLinha(3, 'Reativar')).toBeDisabled()
  })
})

describe('criar', () => {
  it('pede para não usar nome de pessoa e envia nome, fundo e cor', async () => {
    const api = apiDosEstilos([])
    await abrirEstilos(api)
    const dica =
      'Até 24 letras. Este nome pode ser visto por quem não é do clube. Não use nome de pessoa.'
    expect(await screen.findByText(dica, { includeHiddenElements: true })).toBeOnTheScreen()
    expect(nome().props.accessibilityHint).toBe(dica)
    expect(nome().props.maxLength).toBe(24)

    await fireEvent.changeText(nome(), 'Centenário')
    await fireEvent.press(screen.getByRole('radio', { name: 'Claro' }))
    await fireEvent.changeText(cor(), '#0369a1')
    const [listas, marcas] = [quantos(api, ESTILOS), quantos(api, MARCA)]
    await fireEvent.press(botao('Salvar estilo'))

    expect(
      await screen.findByText('Estilo salvo. Quem quiser usá-lo escolhe em “Mais”, “Tema”.'),
    ).toBeOnTheScreen()
    expect(corpoDe(api, CRIAR_ESTILO)).toEqual({ nome: 'Centenário', base: 'claro', cor: '#0369a1' })
    expect(nome().props.value).toBe('')
    // A lista e o seletor de todos acompanham; a escolha deste aparelho não muda.
    await waitFor(() => expect(quantos(api, ESTILOS)).toBeGreaterThan(listas))
    await waitFor(() => expect(quantos(api, MARCA)).toBeGreaterThan(marcas))
    expect(guardado.has('cm.tema')).toBe(false)
    expect(pedidosDeConfirmacao).toHaveLength(0)
  })

  it('o motivo da recusa aparece no campo, e o digitado fica', async () => {
    const motivo = 'Este é o nome de um tema do sistema. Escolha outro.'
    const recusa = erroDaApi(400, 'VALIDATION_ERROR', 'Os dados são inválidos.', { nome: [motivo] })
    await abrirEstilos(apiDosEstilos([], { [CRIAR_ESTILO]: recusa }))
    await fireEvent.changeText(await screen.findByLabelText('Nome'), 'Escuro')
    await fireEvent.press(botao('Salvar estilo'))
    expect(await screen.findByText(motivo)).toBeOnTheScreen()
    expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
    expect(nome().props.value).toBe('Escuro')
  })

  it.each([
    ['LIMITE_DE_ESTILOS_ATIVOS', LIMITE],
    ['NOME_DE_ESTILO_EM_USO', 'Já existe um estilo em uso com este nome. Escolha outro.'],
  ])('%s: mostra o que fazer e lê a lista de novo', async (codigo, texto) => {
    const api = apiDosEstilos([], { [CRIAR_ESTILO]: erroDaApi(409, codigo, texto) })
    await abrirEstilos(api)
    await fireEvent.changeText(await screen.findByLabelText('Nome'), 'Copa')
    const antes = quantos(api, ESTILOS)
    await fireEvent.press(botao('Salvar estilo'))
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ESTILOS)).toBeGreaterThan(antes))
  })

  it('depois de desativar, criar de novo o que ficou sem resposta é outro envio', async () => {
    const chaves: (string | null)[] = []
    const api = apiDosEstilos([estiloDaGestao(1)])
    api.rotas[CRIAR_ESTILO] = (pedido) => {
      chaves.push(pedido.headers.get('Idempotency-Key'))
      throw new TypeError('Network request failed')
    }
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    await abrirEstilos(api)
    await fireEvent.changeText(await screen.findByLabelText('Nome'), 'Copa')
    await fireEvent.press(botao('Salvar estilo'))
    await waitFor(() => expect(botao('Salvar estilo')).toBeEnabled())
    await fireEvent.press(botao('Salvar estilo'))
    await waitFor(() => expect(chaves).toHaveLength(2))
    expect(chaves[1]).toBe(chaves[0])

    await waitFor(() => expect(naLinha(1, 'Desativar')).toBeEnabled())
    await fireEvent.press(naLinha(1, 'Desativar'))
    const botoes = alerta.mock.calls.at(-1)?.[2] as AlertButton[]
    await act(async () => botoes.at(-1)?.onPress?.())
    await screen.findByText('Estilo desativado. Ele continua na lista.')
    await fireEvent.press(botao('Salvar estilo'))
    await waitFor(() => expect(chaves).toHaveLength(3))
    expect(chaves[2]).not.toBe(chaves[0])
  })
})

describe('a prévia', () => {
  it('usa as cores da API só no bloco dela, fora do leitor de tela, com as situações escritas', async () => {
    await abrirEstilos(apiDosEstilos([]))
    expect(await screen.findByText(PREVIA_DO_INICIO)).toBeOnTheScreen()
    await screen.findByTestId('previa-do-estilo', { includeHiddenElements: true })
    expect(screen.queryByTestId('previa-do-estilo')).toBeNull()
    expect(previa().props.pointerEvents).toBe('none')

    const dentro = within(previa())
    const barra = dentro.getByTestId('previa-saldo-parte-0', { includeHiddenElements: true })
    expect(corDoFundo(barra)).toBe(CORES_DO_ESTILO.noDestaque)
    expect(corDoFundo(previa())).toBe(MARCA_NEUTRA.temas.escuro['--tela-fundo'])
    for (const situacao of ['Atrasado', 'A vencer', 'Pago']) {
      expect(dentro.getByText(situacao, { includeHiddenElements: true })).toBeOnTheScreen()
    }
    // O resto da tela continua no tema da pessoa.
    expect(corDoFundo(botao('Salvar estilo'))).toBe('#0A7D32')
  })

  it.each([
    ['ERRO', 'atrasado'],
    ['AVISO', 'a vencer'],
    ['OK', 'pago'],
  ])('%s: avisa da cor parecida e deixa salvar', async (sinal_parecido, situacao) => {
    const api = apiDosEstilos([], { [PREVIA]: () => json(200, previaDoEstilo({ sinal_parecido })) })
    await abrirEstilos(api)
    const aviso = await screen.findByText(
      `Esta cor é parecida com a de "${situacao}". Você pode usar, mas ela pode confundir.`,
    )
    expect(aviso.parent?.props.accessibilityLiveRegion).toBe('polite')
    await fireEvent.changeText(nome(), 'Copa')
    expect(botao('Salvar estilo')).toBeEnabled()
    await fireEvent.press(botao('Salvar estilo'))
    await waitFor(() => expect(quantos(api, CRIAR_ESTILO)).toBe(1))
  })

  it('diz quando os textos usam um tom ajustado, e nada quando não há o que dizer', async () => {
    const { rota } = anotarPrevias((pedida) =>
      json(200, previaDoEstilo({ cor_ajustada: pedida === '#FDE047' ? '#756720' : null })),
    )
    await abrirEstilos(apiDosEstilos([], { [PREVIA]: rota }))
    await screen.findByTestId('previa-do-estilo', { includeHiddenElements: true })
    const ajuste = 'Para dar leitura, os textos usam um tom ajustado desta cor.'
    expect(screen.queryByText(ajuste)).toBeNull()
    expect(screen.queryByText(/^Esta cor é parecida/)).toBeNull()
    await fireEvent.changeText(cor(), '#FDE047')
    expect(await screen.findByText(ajuste)).toBeOnTheScreen()
  })

  it('espera a pausa na digitação, e a cor incompleta não é pedida', async () => {
    const { pedidas, rota } = anotarPrevias(() => json(200, previaDoEstilo()))
    await abrirEstilos(apiDosEstilos([], { [PREVIA]: rota }))
    await waitFor(() => expect(pedidas).toEqual(['escuro #6D28D9']))
    await fireEvent.changeText(cor(), '#C810')
    expect(
      await screen.findByText('Digite a cor inteira, no formato #RRGGBB, para ver a prévia.'),
    ).toBeOnTheScreen()
    await fireEvent.changeText(cor(), '#c8102d')
    await fireEvent.changeText(cor(), '#c8102e')
    await waitFor(() => expect(pedidas).toHaveLength(2))
    expect(pedidas).toEqual(['escuro #6D28D9', 'escuro #C8102E'])
  })

  it('a resposta atrasada de uma cor não vale para a seguinte', async () => {
    let soltar: (resposta: Response) => void = () => undefined
    const atrasada = new Promise<Response>((ok) => (soltar = ok))
    const { pedidas, rota } = anotarPrevias((pedida) =>
      pedida === '#C8102E' ? atrasada : json(200, previaDoEstilo()),
    )
    await abrirEstilos(apiDosEstilos([], { [PREVIA]: rota }))
    await waitFor(() => expect(pedidas).toHaveLength(1))
    await fireEvent.changeText(cor(), '#C8102E')
    await waitFor(() => expect(pedidas).toHaveLength(2))
    expect(screen.getByText('Atualizando a prévia…')).toBeOnTheScreen()
    await fireEvent.changeText(cor(), '#0369A1')
    await waitFor(() => expect(pedidas).toHaveLength(3))
    await waitFor(() => expect(screen.queryByText('Atualizando a prévia…')).toBeNull())

    await act(async () => soltar(json(200, previaDoEstilo({ sinal_parecido: 'ERRO' }))))
    expect(screen.queryByText(ATRASADO)).toBeNull()
  })

  it('a falha não impede salvar e pode ser tentada de novo', async () => {
    const api = apiDosEstilos([], { [PREVIA]: erroDaApi(500, 'INTERNAL_ERROR', 'Falhou.') })
    await abrirEstilos(api)
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(botao('Salvar estilo')).toBeEnabled()
    api.rotas[PREVIA] = () => json(200, previaDoEstilo())
    await fireEvent.press(tentar)
    expect(
      await screen.findByTestId('previa-do-estilo', { includeHiddenElements: true }),
    ).toBeOnTheScreen()
  })
})

describe('editar, desativar e reativar', () => {
  it('editar leva os dados ao formulário, também do desativado e com dois em uso', async () => {
    const editar = rotaDoEstilo(3, 'editar')
    const terceiro = estiloDaGestao(3, { nome: 'Copa', base: 'claro', cor: '#0369A1', ativo: false })
    const api = apiDosEstilos([estiloDaGestao(1), estiloDaGestao(2), terceiro], {
      [editar]: () => json(200, terceiro),
    })
    await abrirEstilos(api)
    await screen.findByText(LIMITE)
    await fireEvent.press(naLinha(3, 'Editar'))
    expect(screen.getByRole('header', { name: 'Editar estilo' })).toBeOnTheScreen()
    expect(nome().props.value).toBe('Copa')
    expect(cor().props.value).toBe('#0369A1')
    expect(screen.getByRole('radio', { name: 'Claro' })).toBeChecked()

    await fireEvent.changeText(nome(), 'Copa 2')
    await fireEvent.press(botao('Salvar alteração'))
    expect(await screen.findByText('Pronto: a alteração foi salva.')).toBeOnTheScreen()
    expect(corpoDe(api, editar)).toEqual({ nome: 'Copa 2', base: 'claro', cor: '#0369A1' })
    expect(screen.queryByRole('header', { name: 'Editar estilo' })).toBeNull()
    expect(pedidosDeConfirmacao).toHaveLength(0)
  })

  it('cancelar a edição volta ao que estava sendo criado', async () => {
    await abrirEstilos(apiDosEstilos([estiloDaGestao(1, { nome: 'Copa' })]))
    await fireEvent.changeText(await screen.findByLabelText('Nome'), 'Verão')
    await fireEvent.press(naLinha(1, 'Editar'))
    expect(nome().props.value).toBe('Copa')
    await fireEvent.press(botao('Cancelar'))
    expect(screen.getByRole('header', { name: 'Novo estilo' })).toBeOnTheScreen()
    expect(nome().props.value).toBe('Verão')
  })

  it('desativar diz o que acontece; em uso neste aparelho, volta ao fundo com um aviso só', async () => {
    guardado.set('cm.tema', `estilo:${idDoEstilo(1)}:escuro`)
    const desativar = rotaDoEstilo(1, 'desativar')
    const api = apiDosEstilos([estiloDaGestao(1, { nome: 'Copa' })], {
      [MARCA]: () => json(200, marcaVigente({ estilos: [estiloDoClube(1)] })),
    })
    api.rotas[desativar] = () => {
      api.rotas[MARCA] = () => json(200, marcaVigente())
      return json(200, estiloDaGestao(1, { ativo: false }))
    }
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    await abrirEstilos(api)
    await screen.findByText(/^1 de 2 em uso\./)
    await fireEvent.press(naLinha(1, 'Desativar'))

    const [titulo, texto, botoes] = alerta.mock.calls.at(-1) ?? []
    expect(titulo).toBe('Desativar')
    expect(texto).toBe(
      'Desativar "Copa"? Quem usa este estilo volta para o tema Escuro. Você pode reativar depois.',
    )
    expect(quantos(api, desativar)).toBe(0)
    await act(async () => (botoes as AlertButton[]).at(-1)?.onPress?.())
    expect(pedidosDeConfirmacao).toHaveLength(1)
    expect(quantos(api, desativar)).toBe(1)

    const aviso = 'O estilo que você usava foi desativado. Agora vale o tema Escuro.'
    expect(await screen.findAllByText(aviso)).toHaveLength(1)
    expect(guardado.get('cm.tema')).toBe('escuro')
  })

  it('reativar envia sem pedir a confirmação do aparelho', async () => {
    const reativar = rotaDoEstilo(1, 'reativar')
    const api = apiDosEstilos([estiloDaGestao(1, { ativo: false })], {
      [reativar]: () => json(200, estiloDaGestao(1)),
    })
    await abrirEstilos(api)
    await screen.findByText(/^0 de 2 em uso\./)
    await fireEvent.press(naLinha(1, 'Reativar'))
    expect(await screen.findByText('Estilo reativado. Ele voltou para “Mais”, “Tema”.')).toBeOnTheScreen()
    expect(quantos(api, reativar)).toBe(1)
    expect(pedidosDeConfirmacao).toHaveLength(0)
  })

  it('sem conexão, nada é enviado', async () => {
    const api = apiDosEstilos([estiloDaGestao(1), estiloDaGestao(2, { ativo: false })])
    await abrirEstilos(api)
    await screen.findByText(/^1 de 2 em uso\./)
    await act(async () => definirRede(false))
    expect(botao('Salvar estilo')).toBeDisabled()
    expect(naLinha(1, 'Desativar')).toBeDisabled()
    expect(naLinha(2, 'Reativar')).toBeDisabled()
  })
})

describe('letra grande e leitor de tela (RNF-21)', () => {
  it.each([1, 2])('com a letra a %s, os alvos têm nome e 44 pontos e a letra acompanha', async (escala) => {
    mockEscala = escala
    await abrirEstilos(apiDosEstilos([estiloDaGestao(1, { nome: 'Abcdefghijklmnopqrstuvwx' })]))
    await screen.findByTestId('previa-do-estilo', { includeHiddenElements: true })
    for (const alvo of [...screen.getAllByRole('button'), ...screen.getAllByRole('radio')]) {
      const bruto = alvo.props.style
      const pronto = typeof bruto === 'function' ? bruto({ pressed: false }) : bruto
      const { minHeight } = StyleSheet.flatten(pronto as never) as { minHeight?: number }
      expect(minHeight).toBeGreaterThanOrEqual(44)
      expect(String(alvo.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
    }
    // Só o que tem letra ou número: o desenho dos ícones tem tamanho fixo na própria biblioteca.
    for (const texto of screen.getAllByText(/[\p{L}\p{N}]/u, { includeHiddenElements: true })) {
      expect(texto.props.allowFontScaling).not.toBe(false)
    }
    // Os dois números da prévia ficam lado a lado enquanto cabem, e um sobre o outro com a letra grande.
    const numeros = screen.getByTestId('previa-numeros', { includeHiddenElements: true })
    expect(StyleSheet.flatten(numeros.props.style as never)).toMatchObject({
      flexDirection: escala > 1 ? 'column' : 'row',
    })
  })
})

describe('na tela da marca', () => {
  it('restaurar o padrão diz que os estilos não mudam', async () => {
    await abrirMarca(apiDaMarca())
    expect(await screen.findByText('Os estilos do clube não mudam.')).toBeOnTheScreen()
  })

  it('o histórico mostra o nome do estilo e o que mudou', async () => {
    const doEstilo = (acao: string, dados: Record<string, unknown>, dia: string) =>
      registroDaMarca({ acao, dados, criado_em: `2026-12-${dia}T10:00:00-03:00` })
    const alterado = {
      nome: 'Copa 2',
      nome_anterior: 'Copa',
      base: 'claro',
      base_anterior: 'escuro',
      cor: '#0369A1',
      cor_anterior: '#0369A1',
    }
    await abrirMarca(
      apiDaMarca({
        [HISTORICO_DA_MARCA]: () =>
          json(200, [
            doEstilo('ESTILO_REATIVADO', { nome: 'Dos anos 80' }, '04'),
            doEstilo('ESTILO_DESATIVADO', { nome: 'Dos anos 90' }, '03'),
            doEstilo('ESTILO_ALTERADO', alterado, '02'),
            doEstilo('ESTILO_CRIADO', { nome: 'Copa', base: 'escuro', cor: '#0369A1' }, '01'),
          ]),
      }),
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Ver histórico' }))
    for (const texto of [
      'Estilo reativado',
      'Dos anos 80',
      'Estilo desativado',
      'Dos anos 90',
      'Estilo alterado',
      'Copa 2',
      'Nome: de Copa para Copa 2',
      'Fundo: de Escuro para Claro',
      'Estilo criado',
      'Copa',
    ]) {
      expect(await screen.findByText(texto)).toBeOnTheScreen()
    }
    expect(screen.queryByText(/^Cor: de/)).toBeNull()
  })
})
