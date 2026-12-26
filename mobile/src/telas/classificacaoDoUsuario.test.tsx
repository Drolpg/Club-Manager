import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  ACOES_DE_PERMISSOES,
  cargoOuSetor,
  detalhe,
  REFERENCIAS,
  referencias,
  rotaDaClassificacao,
  rotaDoDetalhe,
  type DetalheFalso,
} from '@/test/permissoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirMais,
  abrirUsuario,
  apiDaAdministracao,
  idDoUsuario,
  listaDeAparelhos,
  listaDeUsuarios,
  quantos,
  rotaDaAcaoNoUsuario,
  rotaDasSessoes,
  rotaDoHistoricoDoUsuario,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const ID = idDoUsuario(1)
const TESOUREIRO = cargoOuSetor(1, 'Tesoureiro')
const SECRETARIO = cargoOuSetor(2, 'Secretário')
const BASE = cargoOuSetor(3, 'Base')
const EVENTOS = cargoOuSetor(4, 'Eventos')
const OPCOES = referencias({
  cargos: [SECRETARIO, TESOUREIRO].map(({ id, nome }) => ({ id, nome })),
  setores: [BASE, EVENTOS].map(({ id, nome }) => ({ id, nome })),
})
const SO_ATIVO = 'Só usuário ativo pode ser classificado.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const espiarAlerta = () => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
const radio = (nome: string) => screen.getByRole('radio', { name: nome })
const setor = (nome: string) => screen.getByRole('checkbox', { name: nome })
const salvar = () => screen.getByRole('button', { name: 'Salvar classificação' })

function apiDoUsuario(
  atual: DetalheFalso = detalhe({ cargo: TESOUREIRO, setores: [BASE] }),
  extras: Parameters<typeof apiDaAdministracao>[1] = {},
) {
  return apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
    [rotaDoDetalhe(ID)]: () => json(200, atual),
    [REFERENCIAS]: () => json(200, OPCOES),
    [rotaDoHistoricoDoUsuario(ID)]: () => json(200, []),
    [rotaDasSessoes(ID)]: listaDeAparelhos(),
    ...extras,
  })
}

async function abrir(...argumentos: Parameters<typeof apiDoUsuario>) {
  const api = apiDoUsuario(...argumentos)
  await abrirUsuario(api, ID)
  await screen.findByRole('header', { name: 'Classificação' })
  return api
}

const corpoEnviado = (api: ReturnType<typeof apiDoUsuario>) =>
  api.pedidos.find((pedido) => pedido.rota === rotaDaClassificacao(ID))?.corpo

/** Toca em "Salvar classificação" e confirma no diálogo. */
async function salvarEConfirmar(alerta: ReturnType<typeof espiarAlerta>) {
  await fireEvent.press(salvar())
  await act(async () => alerta.mock.calls.at(-1)?.[2]?.[1]?.onPress?.())
}

describe('"Classificação" na tela do usuário (RF-169)', () => {
  it('mostra o cargo e os setores atuais marcados, com as opções ativas', async () => {
    await abrir()
    await screen.findByRole('radio', { name: 'Tesoureiro' })
    expect(radio('Tesoureiro')).toBeChecked()
    expect(radio('Secretário')).not.toBeChecked()
    expect(radio('Sem cargo')).not.toBeChecked()
    expect(setor('Base')).toBeChecked()
    expect(setor('Eventos')).not.toBeChecked()
  })

  it('o cargo atual inativo aparece indicado como inativo e selecionado', async () => {
    await abrir(detalhe({ cargo: cargoOuSetor(9, 'Roupeiro', false) }))
    await screen.findByRole('radio', { name: 'Tesoureiro' })
    expect(radio('Roupeiro (inativo)')).toBeChecked()
  })

  it('classificar pede confirmação, envia um pedido só e atualiza detalhe, lista e histórico', async () => {
    const alerta = espiarAlerta()
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir(detalhe(), {
      [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1, { com_cargo: false })),
      [rotaDaClassificacao(ID)]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await screen.findByText('Diretor · Sem cargo')
    await fireEvent.press(screen.getByTestId('usuario-historico'))
    await fireEvent.press(await screen.findByRole('radio', { name: 'Secretário' }))
    await fireEvent.press(setor('Eventos'))

    await fireEvent.press(salvar())
    const [titulo, mensagem, botoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Salvar classificação')
    expect(mensagem).toBe(
      'A classificação de Diego Lima passa a valer agora, e a pessoa recebe uma notificação.',
    )
    expect(botoes?.map((botao) => botao.text)).toEqual(['Cancelar', 'Salvar classificação'])
    await act(async () => botoes?.[0]?.onPress?.())
    expect(quantos(api, rotaDaClassificacao(ID))).toBe(0)

    await act(async () => {
      botoes?.[1]?.onPress?.()
      botoes?.[1]?.onPress?.()
    })
    expect(salvar()).toBeDisabled()
    expect(quantos(api, rotaDaClassificacao(ID))).toBe(1)
    expect(corpoEnviado(api)).toEqual({ cargo_id: SECRETARIO.id, setor_ids: [EVENTOS.id] })

    const antes = {
      detalhe: quantos(api, rotaDoDetalhe(ID)),
      usuarios: quantos(api, USUARIOS),
      historico: quantos(api, rotaDoHistoricoDoUsuario(ID)),
    }
    const depois = detalhe({ cargo: SECRETARIO, setores: [EVENTOS] })
    api.rotas[rotaDoDetalhe(ID)] = () => json(200, depois)
    api.rotas[USUARIOS] = listaDeUsuarios(usuarioDoAdmin(1, { com_cargo: true }))
    await act(async () => responder(json(200, depois)))

    expect(await screen.findByText('Diretor · Com cargo')).toBeOnTheScreen()
    expect(radio('Secretário')).toBeChecked()
    expect(setor('Eventos')).toBeChecked()
    await waitFor(() => expect(quantos(api, rotaDoDetalhe(ID))).toBe(antes.detalhe + 1))
    expect(quantos(api, USUARIOS)).toBe(antes.usuarios + 1)
    expect(quantos(api, rotaDoHistoricoDoUsuario(ID))).toBe(antes.historico + 1)
  })

  it('"Sem cargo" desabilita e limpa os setores, e envia cargo nulo sem setores', async () => {
    const alerta = espiarAlerta()
    const depois = detalhe()
    const api = await abrir(undefined, { [rotaDaClassificacao(ID)]: () => json(200, depois) })
    await screen.findByRole('radio', { name: 'Tesoureiro' })

    await fireEvent.press(radio('Sem cargo'))
    for (const nome of ['Base', 'Eventos']) {
      expect(setor(nome)).toBeDisabled()
      expect(setor(nome)).not.toBeChecked()
    }
    // Voltar a um cargo não traz de volta o que foi limpo.
    await fireEvent.press(radio('Tesoureiro'))
    expect(setor('Base')).toBeEnabled()
    expect(setor('Base')).not.toBeChecked()
    await fireEvent.press(radio('Sem cargo'))

    api.rotas[rotaDoDetalhe(ID)] = () => json(200, depois)
    api.rotas[USUARIOS] = listaDeUsuarios(usuarioDoAdmin(1, { com_cargo: false }))
    await salvarEConfirmar(alerta)
    expect(alerta.mock.calls[0]?.[1]).toBe(
      'Diego Lima fica sem cargo e sem setores, volta ao dashboard básico e recebe uma notificação.',
    )
    expect(corpoEnviado(api)).toEqual({ cargo_id: null, setor_ids: [] })
    expect(await screen.findByText('Diretor · Sem cargo')).toBeOnTheScreen()
    expect(radio('Sem cargo')).toBeChecked()
  })

  const ANTIGO = cargoOuSetor(8, 'Antigo', false)
  const comSetorInativo = () => detalhe({ cargo: TESOUREIRO, setores: [BASE, ANTIGO] })

  it('um setor inativo do usuário aparece marcado, segue no envio e a recusa aparece', async () => {
    const alerta = espiarAlerta()
    const api = await abrir(comSetorInativo(), {
      [rotaDaClassificacao(ID)]: erroDaApi(409, 'SETOR_INATIVO', 'da API'),
    })
    await screen.findByRole('radio', { name: 'Tesoureiro' })
    expect(setor('Antigo (inativo)')).toBeChecked()

    await salvarEConfirmar(alerta)
    expect(corpoEnviado(api)).toEqual({ cargo_id: TESOUREIRO.id, setor_ids: [ANTIGO.id, BASE.id] })
    expect(
      await screen.findByText('Há um setor inativo na lista. Reative-o ou escolha outro.'),
    ).toBeOnTheScreen()
    expect(setor('Antigo (inativo)')).toBeChecked()
  })

  it('o setor inativo desmarcado sai do envio e continua na lista', async () => {
    const alerta = espiarAlerta()
    const atual = comSetorInativo()
    const api = await abrir(atual, { [rotaDaClassificacao(ID)]: () => json(200, atual) })
    await screen.findByRole('radio', { name: 'Tesoureiro' })
    await fireEvent.press(setor('Antigo (inativo)'))
    expect(setor('Antigo (inativo)')).not.toBeChecked()
    await salvarEConfirmar(alerta)
    expect(corpoEnviado(api)).toEqual({ cargo_id: TESOUREIRO.id, setor_ids: [BASE.id] })
  })

  it('um setor do usuário fora das opções não some sem o admin desmarcar', async () => {
    const alerta = espiarAlerta()
    // Desativado entre a consulta do detalhe e a das opções: o detalhe ainda o traz como ativo.
    const recente = cargoOuSetor(7, 'Recente')
    const atual = detalhe({ cargo: TESOUREIRO, setores: [recente] })
    const api = await abrir(atual, { [rotaDaClassificacao(ID)]: () => json(200, atual) })
    await screen.findByRole('radio', { name: 'Tesoureiro' })
    expect(setor('Recente')).toBeChecked()
    await salvarEConfirmar(alerta)
    expect(corpoEnviado(api)).toEqual({ cargo_id: TESOUREIRO.id, setor_ids: [recente.id] })
  })

  it('sem a ação "classificar", só o texto, sem formulário nem referências', async () => {
    const api = await abrir(detalhe({ acoes: ['conceder_acesso_total'] }))
    expect(await screen.findByText(SO_ATIVO)).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Salvar classificação' })).toBeNull()
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
    expect(quantos(api, REFERENCIAS)).toBe(0)
  })

  it.each([
    ['CARGO_INATIVO', 'Este cargo está inativo. Reative-o ou escolha outro.'],
    ['SETOR_INATIVO', 'Há um setor inativo na lista. Reative-o ou escolha outro.'],
    ['USUARIO_NAO_ESTA_ATIVO', SO_ATIVO],
  ])('a recusa %s mostra o texto do site e recarrega as opções', async (codigo, texto) => {
    const alerta = espiarAlerta()
    const api = await abrir(undefined, { [rotaDaClassificacao(ID)]: erroDaApi(409, codigo, 'da API') })
    await screen.findByRole('radio', { name: 'Tesoureiro' })
    const antes = quantos(api, REFERENCIAS)
    await salvarEConfirmar(alerta)
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, REFERENCIAS)).toBe(antes + 1))
  })

  it('um 403 mostra a mensagem e reconsulta só as ações de permissões', async () => {
    const alerta = espiarAlerta()
    const api = apiDoUsuario(undefined, {
      [ACOES_DE_PERMISSOES]: () => json(200, { acoes: ['gerenciar_cargos'] }),
      [rotaDaClassificacao(ID)]: erroDaApi(403, 'PERMISSION_DENIED', 'da API'),
    })
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId('mais-usuarios'))
    await fireEvent.press(await screen.findByTestId(`usuario-${ID}`))
    await screen.findByRole('radio', { name: 'Tesoureiro' })
    const antes = { acoes: quantos(api, ACOES_DE_PERMISSOES), detalhe: quantos(api, rotaDoDetalhe(ID)) }

    await salvarEConfirmar(alerta)
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DE_PERMISSOES)).toBe(antes.acoes + 1))
    expect(quantos(api, rotaDoDetalhe(ID))).toBe(antes.detalhe)
  })

  it('uma ação de conta recarrega a classificação', async () => {
    const alerta = espiarAlerta()
    const inativo = usuarioDoAdmin(1, { situacao: 'INATIVO', acoes: ['reativar'] })
    const api = await abrir(undefined, {
      [rotaDaAcaoNoUsuario(ID, 'desativar')]: () => json(200, inativo),
    })
    await screen.findByRole('radio', { name: 'Tesoureiro' })
    const antes = quantos(api, rotaDoDetalhe(ID))

    await fireEvent.press(screen.getByRole('button', { name: 'Desativar' }))
    api.rotas[USUARIOS] = listaDeUsuarios(inativo)
    api.rotas[rotaDoDetalhe(ID)] = () => json(200, detalhe({ acoes: ['conceder_acesso_total'] }))
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    expect(await screen.findByText(SO_ATIVO)).toBeOnTheScreen()
    expect(quantos(api, rotaDoDetalhe(ID))).toBe(antes + 1)
  })

  it('sem rede, o carregado continua e "Salvar classificação" fica bloqueado', async () => {
    await abrir()
    await screen.findByRole('radio', { name: 'Tesoureiro' })
    await act(async () => definirRede(false))
    expect(radio('Tesoureiro')).toBeChecked()
    expect(salvar()).toBeDisabled()
  })

  it.each([
    ['do detalhe', rotaDoDetalhe(ID)],
    ['das referências', REFERENCIAS],
  ])('a falha %s mostra o erro e deixa tentar de novo', async (_qual, rota) => {
    const api = await abrir(undefined, { [rota]: erroDaApi(500, 'ERRO', 'A consulta falhou.') })
    expect(await screen.findByText('A consulta falhou.')).toBeOnTheScreen()
    api.rotas[rota] =
      rota === REFERENCIAS
        ? () => json(200, OPCOES)
        : () => json(200, detalhe({ cargo: TESOUREIRO, setores: [BASE] }))
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('radio', { name: 'Tesoureiro' })).toBeChecked()
  })
})
