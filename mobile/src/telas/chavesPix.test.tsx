import { QueryClient } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  abrirCatalogo,
  apiDosCatalogos,
  CADASTRAR_CHAVE_PIX,
  chavePix,
  CHAVES_PIX,
  idDoCatalogo,
  listaDe,
  rotaDaChavePix,
} from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { ACOES_DO_FINANCEIRO } from '@/test/painelFalso'
import { definirRede } from '@/test/redeFalsa'
import { quantos } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const ID = idDoCatalogo(1)
const AVISO =
  'Atenção (LGPD): o CPF cadastrado como chave Pix é um dado pessoal do titular exibido nas cobranças ' +
  'para pagamento. Prefira CNPJ do clube, e-mail institucional ou chave aleatória.'
const cartao = (id: string) => within(screen.getByTestId(`chave-pix-${id}`))
const espiarAlerta = () => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
const confirmarNoDialogo = (alerta: ReturnType<typeof espiarAlerta>) =>
  act(async () => alerta.mock.calls.at(-1)?.[2]?.[1]?.onPress?.())

async function abrir(extras: Record<string, Responder> = {}) {
  const api = apiDosCatalogos(extras)
  await abrirCatalogo(api, '/chaves-pix', 'Chaves Pix')
  return api
}

const corpoDe = (api: Awaited<ReturnType<typeof abrir>>, caminho: string) =>
  api.pedidos.find((pedido) => pedido.rota === caminho)?.corpo

async function escolherTipo(nome: string) {
  await fireEvent.press(screen.getByRole('button', { name: /^Tipo da chave,/ }))
  await fireEvent.press(screen.getByRole('radio', { name: nome }))
}

async function preencher(chave: string) {
  await fireEvent.changeText(screen.getByLabelText('Chave'), chave)
  await fireEvent.changeText(screen.getByLabelText('Nome do recebedor'), 'Clube Exemplo')
  await fireEvent.changeText(screen.getByLabelText('Cidade'), 'Curitiba')
}

const cadastrar = () => screen.getByRole('button', { name: 'Cadastrar chave Pix' })
const marcaDePadrao = () => screen.getByRole('checkbox', { name: 'Definir como chave padrão' })

describe('chaves Pix (RF-169)', () => {
  it('lista todas por inteiro, com tipo legível, selos e os botões que a API traz', async () => {
    const consultas: string[] = []
    await abrir({
      [CHAVES_PIX]: (pedido) => {
        consultas.push(new URL(pedido.url).search)
        return json(200, [
          chavePix(1, { padrao: true }),
          chavePix(2, { tipo: 'ALEATORIA', chave: '123e4567-e89b-12d3-a456-426614174000' }),
          chavePix(3, { tipo: 'TELEFONE', chave: '+5511999990000', ativa: false }),
          chavePix(4, { tipo: 'CNPJ', chave: 'cnpj-inventado', acoes: [] }),
        ])
      },
    })
    await screen.findByText('E-mail: pix1@clube.example — Clube Exemplo (Curitiba)')
    expect(consultas).toEqual(['?todas=true'])
    expect(
      screen.getByText(
        'Chave aleatória: 123e4567-e89b-12d3-a456-426614174000 — Clube Exemplo (Curitiba)',
      ),
    ).toBeOnTheScreen()
    expect(screen.getByText('Telefone: +5511999990000 — Clube Exemplo (Curitiba)')).toBeOnTheScreen()
    expect(screen.getByText('CNPJ: cnpj-inventado — Clube Exemplo (Curitiba)')).toBeOnTheScreen()

    expect(cartao(ID).getByText('Padrão')).toBeOnTheScreen()
    expect(cartao(ID).getByRole('button', { name: 'Editar' })).toBeOnTheScreen()
    expect(cartao(ID).getByRole('button', { name: 'Desativar' })).toBeOnTheScreen()
    expect(cartao(ID).queryByRole('button', { name: 'Marcar padrão' })).toBeNull()
    expect(cartao(idDoCatalogo(2)).getByRole('button', { name: 'Marcar padrão' })).toBeOnTheScreen()
    expect(cartao(idDoCatalogo(2)).queryByText('Padrão')).toBeNull()
    expect(cartao(idDoCatalogo(3)).getByText('Inativa')).toBeOnTheScreen()
    expect(cartao(idDoCatalogo(3)).getByRole('button', { name: 'Reativar' })).toBeOnTheScreen()
    expect(cartao(idDoCatalogo(3)).queryByRole('button', { name: 'Desativar' })).toBeNull()
    expect(cartao(idDoCatalogo(4)).queryAllByRole('button')).toHaveLength(0)
  })

  it('a lista vazia é dita por extenso', async () => {
    await abrir()
    expect(await screen.findByText('Nenhuma chave Pix cadastrada.')).toBeOnTheScreen()
  })

  it('o formulário começa em "E-mail", com os limites e sem aviso', async () => {
    await abrir()
    await screen.findByText('Nenhuma chave Pix cadastrada.')
    expect(screen.getByRole('header', { name: 'Nova chave Pix' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Tipo da chave, E-mail' })).toBeOnTheScreen()
    expect(screen.getByLabelText('Chave').props.maxLength).toBe(140)
    expect(screen.getByLabelText('Nome do recebedor').props.maxLength).toBe(100)
    expect(screen.getByLabelText('Cidade').props.maxLength).toBe(60)
    expect(marcaDePadrao()).not.toBeChecked()
    expect(screen.queryByText(AVISO)).toBeNull()

    await fireEvent.press(screen.getByRole('button', { name: 'Tipo da chave, E-mail' }))
    for (const nome of ['E-mail', 'Telefone', 'CNPJ', 'CPF', 'Chave aleatória']) {
      expect(screen.getByRole('radio', { name: nome })).toBeOnTheScreen()
    }
  })

  it('escolher "CPF" mostra o aviso de LGPD palavra por palavra', async () => {
    await abrir()
    await screen.findByText('Nenhuma chave Pix cadastrada.')
    await escolherTipo('CPF')
    expect(screen.getByRole('alert')).toHaveTextContent(AVISO)
    await escolherTipo('CNPJ')
    expect(screen.queryByText(AVISO)).toBeNull()
  })

  it('cadastrar envia tudo, limpa só a chave e o padrão, atualiza e não repete o pedido', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const invalidadas = jest.spyOn(QueryClient.prototype, 'invalidateQueries')
    const api = await abrir({
      [CADASTRAR_CHAVE_PIX]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await screen.findByText('Nenhuma chave Pix cadastrada.')
    await preencher('novo@clube.example')
    await fireEvent.press(marcaDePadrao())
    const alerta = espiarAlerta()
    const botao = cadastrar()
    await act(async () => {
      void fireEvent.press(botao)
      void fireEvent.press(botao)
    })
    await confirmarNoDialogo(alerta)
    await confirmarNoDialogo(alerta)
    expect(cadastrar()).toBeDisabled()
    expect(quantos(api, CADASTRAR_CHAVE_PIX)).toBe(1)
    expect(corpoDe(api, CADASTRAR_CHAVE_PIX)).toEqual({
      tipo: 'EMAIL',
      chave: 'novo@clube.example',
      nome_recebedor: 'Clube Exemplo',
      cidade: 'Curitiba',
      padrao: true,
    })

    const criada = chavePix(1, { chave: 'novo@clube.example', padrao: true })
    api.rotas[CHAVES_PIX] = listaDe(criada)
    invalidadas.mockClear()
    await act(async () => responder(json(201, criada)))
    expect(await screen.findByText(/novo@clube\.example/)).toBeOnTheScreen()
    expect(screen.getByLabelText('Chave').props.value).toBe('')
    expect(screen.getByLabelText('Nome do recebedor').props.value).toBe('Clube Exemplo')
    expect(screen.getByLabelText('Cidade').props.value).toBe('Curitiba')
    expect(marcaDePadrao()).not.toBeChecked()
    expect(invalidadas.mock.calls.map(([filtro]) => filtro?.queryKey)).toEqual([
      ['financeiro', 'chaves-pix'],
    ])
  })

  it('o app não valida o formato: envia e mostra os erros por campo da API', async () => {
    const api = await abrir({
      [CADASTRAR_CHAVE_PIX]: erroDaApi(400, 'VALIDATION_ERROR', 'da API', {
        chave: ['Chave inválida para este tipo.'],
        nome_recebedor: ['Informe o nome.'],
        cidade: ['Informe a cidade.'],
      }),
    })
    await screen.findByText('Nenhuma chave Pix cadastrada.')
    await escolherTipo('CPF')
    await fireEvent.changeText(screen.getByLabelText('Chave'), 'nao-e-cpf')
    const alerta = espiarAlerta()
    await fireEvent.press(cadastrar())
    await confirmarNoDialogo(alerta)
    expect(await screen.findByText('Chave inválida para este tipo.')).toBeOnTheScreen()
    expect(screen.getByText('Informe o nome.')).toBeOnTheScreen()
    expect(screen.getByText('Informe a cidade.')).toBeOnTheScreen()
    expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Chave').props.value).toBe('nao-e-cpf')
    expect(corpoDe(api, CADASTRAR_CHAVE_PIX)).toMatchObject({ tipo: 'CPF', chave: 'nao-e-cpf' })
  })

  it('editar abre no item, avisa em "CPF"; "Cancelar" não envia e "Salvar chave" envia', async () => {
    const editada = chavePix(1, { chave: 'outro@clube.example' })
    const api = await abrir({
      [CHAVES_PIX]: listaDe(chavePix(1)),
      [rotaDaChavePix(ID, 'editar')]: () => json(200, editada),
    })
    await screen.findByText(/pix1@clube/)

    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }))
    const item = () => cartao(ID)
    expect(item().getByLabelText('Chave').props.value).toBe('pix1@clube.example')
    expect(item().getByLabelText('Nome do recebedor').props.value).toBe('Clube Exemplo')
    expect(item().getByLabelText('Cidade').props.value).toBe('Curitiba')
    await fireEvent.press(item().getByRole('button', { name: 'Tipo da chave, E-mail' }))
    await fireEvent.press(item().getByRole('radio', { name: 'CPF' }))
    expect(item().getByRole('alert')).toHaveTextContent(AVISO)
    await fireEvent.press(item().getByRole('button', { name: 'Cancelar' }))
    expect(item().queryByLabelText('Chave')).toBeNull()
    expect(screen.queryByText(AVISO)).toBeNull()
    expect(quantos(api, rotaDaChavePix(ID, 'editar'))).toBe(0)

    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }))
    await fireEvent.changeText(item().getByLabelText('Chave'), 'outro@clube.example')
    api.rotas[CHAVES_PIX] = listaDe(editada)
    const alerta = espiarAlerta()
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar chave' }))
    await confirmarNoDialogo(alerta)
    expect(await screen.findByText(/outro@clube\.example/)).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Salvar chave' })).toBeNull()
    expect(corpoDe(api, rotaDaChavePix(ID, 'editar'))).toEqual({
      tipo: 'EMAIL',
      chave: 'outro@clube.example',
      nome_recebedor: 'Clube Exemplo',
      cidade: 'Curitiba',
    })
    expect(screen.getByText('Pronto: a alteração foi salva.')).toBeOnTheScreen()
  })

  it('o erro de campo da edição aparece no item editado, não no cadastro', async () => {
    await abrir({
      [CHAVES_PIX]: listaDe(chavePix(1)),
      [rotaDaChavePix(ID, 'editar')]: erroDaApi(400, 'VALIDATION_ERROR', 'da API', {
        chave: ['Chave inválida.'],
      }),
    })
    await screen.findByText(/pix1@clube/)
    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }))
    const alerta = espiarAlerta()
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar chave' }))
    await confirmarNoDialogo(alerta)
    expect(await screen.findByText('Chave inválida.')).toBeOnTheScreen()
    expect(cartao(ID).getByText('Chave inválida.')).toBeOnTheScreen()
    expect(screen.getAllByText('Chave inválida.')).toHaveLength(1)
  })

  it.each([
    [
      'Marcar padrão',
      'marcar-padrao',
      false,
      'Esta chave passa a ser usada por padrão nas novas cobranças, no lugar da chave padrão atual.',
    ],
    [
      'Desativar',
      'desativar',
      false,
      'Esta chave deixa de aparecer nas novas cobranças. Cobranças já emitidas mantêm a chave gravada.',
    ],
    [
      'Desativar',
      'desativar',
      true,
      'Esta chave deixa de ser a padrão e sai das novas cobranças. Cobranças já emitidas mantêm a chave ' +
        'gravada.',
    ],
  ] as const)('"%s" (%s, padrão: %s) confirma e envia um pedido só', async (rotulo, acao, padrao, texto) => {
    const alerta = espiarAlerta()
    const rota = rotaDaChavePix(ID, acao)
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir({
      [CHAVES_PIX]: listaDe(chavePix(1, { padrao })),
      [rota]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await screen.findByText(/pix1@clube/)

    await fireEvent.press(screen.getByRole('button', { name: rotulo }))
    const [titulo, mensagem, opcoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe(rotulo)
    expect(mensagem).toBe(texto)
    expect(opcoes?.map((opcao) => opcao.text)).toEqual(['Cancelar', rotulo])
    await act(async () => opcoes?.[0]?.onPress?.())
    expect(quantos(api, rota)).toBe(0)

    await act(async () => {
      opcoes?.[1]?.onPress?.()
      opcoes?.[1]?.onPress?.()
    })
    expect(screen.getByRole('button', { name: rotulo })).toBeDisabled()
    expect(quantos(api, rota)).toBe(1)

    const depois = chavePix(1, acao === 'desativar' ? { ativa: false } : { padrao: true })
    api.rotas[CHAVES_PIX] = listaDe(depois)
    await act(async () => responder(json(200, depois)))
    expect(await screen.findByText(acao === 'desativar' ? 'Inativa' : 'Padrão')).toBeOnTheScreen()
  })

  it('reativar confirma no diálogo e envia', async () => {
    const alerta = espiarAlerta()
    const rota = rotaDaChavePix(ID, 'reativar')
    const api = await abrir({
      [CHAVES_PIX]: listaDe(chavePix(1, { ativa: false })),
      [rota]: () => json(200, chavePix(1)),
    })
    await screen.findByText('Inativa')
    api.rotas[CHAVES_PIX] = listaDe(chavePix(1))
    await fireEvent.press(screen.getByRole('button', { name: 'Reativar' }))
    await confirmarNoDialogo(alerta)
    await waitFor(() => expect(screen.queryByText('Inativa')).toBeNull())
    expect(screen.queryByText('Padrão')).toBeNull()
    expect(quantos(api, rota)).toBe(1)
    expect(alerta).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['CHAVE_PIX_INATIVA', 'Esta chave Pix está inativa.'],
    ['JA_ESTA_ATIVO', 'Este item já está ativo.'],
    ['JA_ESTA_INATIVO', 'Este item já está inativo.'],
  ])('a recusa %s mostra o texto do catálogo', async (codigo, texto) => {
    await abrir({
      [CHAVES_PIX]: listaDe(chavePix(1, { ativa: false })),
      [rotaDaChavePix(ID, 'reativar')]: erroDaApi(422, codigo, 'da API'),
    })
    await screen.findByText('Inativa')
    const alerta = espiarAlerta()
    await fireEvent.press(screen.getByRole('button', { name: 'Reativar' }))
    await confirmarNoDialogo(alerta)
    expect(await screen.findByText(texto)).toBeOnTheScreen()
  })

  it('um 403 na escrita mostra a mensagem e reconsulta só as ações do financeiro', async () => {
    const api = await abrir({ [CADASTRAR_CHAVE_PIX]: erroDaApi(403, 'PERMISSION_DENIED') })
    await screen.findByText('Nenhuma chave Pix cadastrada.')
    const antes = { acoes: quantos(api, ACOES_DO_FINANCEIRO), lista: quantos(api, CHAVES_PIX) }
    await preencher('x@clube.example')
    const alerta = espiarAlerta()
    await fireEvent.press(cadastrar())
    await confirmarNoDialogo(alerta)
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DO_FINANCEIRO)).toBe(antes.acoes + 1))
    expect(quantos(api, CHAVES_PIX)).toBe(antes.lista)
  })

  it('a falha da lista mostra a mensagem e oferece "Tentar de novo"', async () => {
    const api = await abrir({ [CHAVES_PIX]: erroDaApi(500, 'ERRO', 'A lista falhou.') })
    expect(await screen.findByText('A lista falhou.')).toBeOnTheScreen()
    api.rotas[CHAVES_PIX] = listaDe(chavePix(1))
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText(/pix1@clube/)).toBeOnTheScreen()
  })
})
