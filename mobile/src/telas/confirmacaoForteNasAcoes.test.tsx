// As ações sensíveis do admin e da marca: nenhum pedido sai antes da confirmação do aparelho (ADR-027).
import { act, fireEvent, screen } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'

import { erroDaApi, json, semConteudo, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  abrirCatalogo,
  apiDosCatalogos,
  CADASTRAR_CHAVE_PIX,
  chavePix,
  CHAVES_PIX,
  listaDe,
  rotaDaChavePix,
} from '@/test/catalogosFalsos'
import { abrirEstilos, apiDosEstilos, estiloDaGestao, rotaDoEstilo } from '@/test/estilosFalsos'
import { abrirMarca, apiDaMarca, RESTAURAR_MARCA } from '@/test/marcaGestaoFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirItens,
  abrirPermissoes,
  apiDasConcessoes,
  apiDasPermissoes,
  cargoOuSetor,
  CONCEDER,
  concessao,
  CONCESSOES,
  detalhe,
  item,
  listaDeItens,
  REFERENCIAS,
  referencias,
  rotaDaClassificacao,
  rotaDeRevogar,
  rotaDoAcessoTotal,
  rotaDoDetalhe,
  rotaDoItem,
  rotaDosItens,
  type DetalheFalso,
  type Tipo,
} from '@/test/permissoesFalsas'
import {
  NIVEL,
  definirNivel,
  pedidosDeConfirmacao,
  recusarConfirmacao,
  segurarConfirmacao,
} from '@/test/protecaoFalsa'
import { definirRede } from '@/test/redeFalsa'
import { ID_ATIVO, TELAS } from '@/test/telasDosCatalogos'
import {
  abrirConvites,
  abrirUsuario,
  aparelho,
  apiDaAdministracao,
  convite,
  CONVITES,
  idDoAparelho,
  idDoConvite,
  idDoUsuario,
  listaDeAparelhos,
  listaDeConvites,
  listaDeUsuarios,
  quantos,
  rotaDaAcaoNoUsuario,
  rotaDasSessoes,
  rotaDeEncerrarSessao,
  rotaDeEncerrarTodas,
  rotaDeRegenerar,
  rotaDeRevogar as rotaDeRevogarConvite,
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

const SEM_BLOQUEIO = 'Configure um bloqueio de tela para fazer isto.'
const CANCELADA = 'Confirmação cancelada. A ação não foi executada.'
const FALHOU = 'Não foi possível confirmar sua identidade neste aparelho. Tente de novo.'
const ID = idDoUsuario(1)
const semRede = erroDaApi(500, 'INTERNAL_ERROR')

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
type Alerta = ReturnType<typeof espiarAlerta>

/** O botão de confirmar do último diálogo aberto. */
function destrutivo(alerta: Alerta): () => void {
  const botoes = alerta.mock.calls.at(-1)?.[2] as AlertButton[]
  return botoes.find((botao) => botao.style === 'destructive')?.onPress as () => void
}
const confirmarNoDialogo = (alerta: Alerta) => act(async () => destrutivo(alerta)())

interface Aberta {
  api: ReturnType<typeof apiDaAdministracao>
  /** O botão da tela que abre o diálogo de confirmação. */
  botao: () => ReturnType<typeof screen.getByRole>
}

interface Acao {
  nome: string
  rota: string
  abrir: (resposta: Responder) => Promise<Aberta>
}

const porNome = (nome: string) => () => screen.getByRole('button', { name: nome })
const porId = (testID: string) => () => screen.getByTestId(testID)

async function usuarioAberto(
  extras: Record<string, Responder>,
  acoes: string[] = [],
  dados: DetalheFalso = detalhe(),
) {
  const api = apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1, { acoes })),
    [rotaDoDetalhe(ID)]: () => json(200, dados),
    [REFERENCIAS]: () => json(200, referencias()),
    [CONCESSOES]: () => json(200, []),
    [rotaDoHistoricoDoUsuario(ID)]: () => json(200, []),
    [rotaDasSessoes(ID)]: listaDeAparelhos(aparelho(1)),
    ...extras,
  })
  await abrirUsuario(api, ID)
  await screen.findByRole('header', { name: 'Permissões' })
  await screen.findByText('Aparelho 1 · Android')
  return api
}

function acaoDoUsuario(nome: string, acao: string, caminho: string, rotulo: string): Acao {
  const rota = rotaDaAcaoNoUsuario(ID, caminho)
  return {
    nome,
    rota,
    abrir: async (resposta) => ({
      api: await usuarioAberto({ [rota]: resposta }, [acao]),
      botao: porNome(rotulo),
    }),
  }
}

function acaoDoAparelho(nome: string, rota: string, botao: Aberta['botao']): Acao {
  const abrir = async (resposta: Responder) => ({
    api: await usuarioAberto({ [rota]: resposta }),
    botao,
  })
  return { nome, rota, abrir }
}

function acaoDoConvite(nome: string, rota: string, testID: string): Acao {
  return {
    nome,
    rota,
    abrir: async (resposta) => {
      const api = apiDaAdministracao(['gerenciar_convites'], {
        [CONVITES]: listaDeConvites(convite(1)),
        [rota]: resposta,
      })
      await abrirConvites(api)
      await screen.findByTestId(testID)
      return { api, botao: porId(testID) }
    },
  }
}

function acaoDoItem(tipo: Tipo, acao: 'desativar' | 'reativar', rotulo: string): Acao {
  const atual = item(1, { ativo: acao === 'desativar' })
  const rota = rotaDoItem(tipo, atual.id, acao)
  return {
    nome: `${rotulo} em ${tipo}`,
    rota,
    abrir: async (resposta) => {
      const api = apiDasPermissoes(undefined, { [rotaDosItens(tipo)]: listaDeItens(atual), [rota]: resposta })
      await abrirItens(api, tipo)
      await screen.findByTestId(`item-${atual.id}`)
      return { api, botao: porNome(rotulo) }
    },
  }
}

function acaoDeCatalogo(indice: number): Acao {
  const tela = TELAS[indice]!
  return {
    nome: `desativar em ${tela.nome}`,
    rota: tela.desativar,
    abrir: async (resposta) => {
      const api = apiDosCatalogos({ [tela.lista]: tela.itens, [tela.desativar]: resposta })
      await abrirCatalogo(api, tela.rota, tela.titulo)
      await screen.findByText(tela.carregado)
      return { api, botao: porNome('Desativar') }
    },
  }
}

const CONCEDIDA = concessao(1)

async function chavesAbertas(rota: string, resposta: Responder) {
  const api = apiDosCatalogos({ [CHAVES_PIX]: listaDe(chavePix(1)), [rota]: resposta })
  await abrirCatalogo(api, '/chaves-pix', 'Chaves Pix')
  await screen.findByText(/pix1@clube/)
  return api
}

async function preencherChaveNova() {
  await fireEvent.changeText(screen.getByLabelText('Chave'), 'novo@clube.example')
  await fireEvent.changeText(screen.getByLabelText('Nome do recebedor'), 'Clube Exemplo')
  await fireEvent.changeText(screen.getByLabelText('Cidade'), 'Curitiba')
}

const marcaDePadrao = () => screen.getByRole('checkbox', { name: 'Definir como chave padrão' })

/** Abre o formulário da correção e o preenche; o botão é o de enviar. */
function correcaoDaConta(
  nome: string,
  acao: string,
  caminho: string,
  { abrir: rotulo, campo, valor, enviar }: { abrir: string; campo: string; valor: string; enviar: string },
): Acao {
  const rota = rotaDaAcaoNoUsuario(ID, caminho)
  return {
    nome,
    rota,
    abrir: async (resposta) => {
      const api = await usuarioAberto({ [rota]: resposta }, [acao])
      await fireEvent.press(screen.getByRole('button', { name: rotulo }))
      await fireEvent.changeText(screen.getByLabelText(campo), valor)
      return { api, botao: porNome(enviar) }
    },
  }
}

const ACOES: Acao[] = [
  acaoDoUsuario('1. desativar usuário', 'desativar', 'desativar', 'Desativar'),
  acaoDoUsuario('2. reativar usuário', 'reativar', 'reativar', 'Reativar'),
  acaoDoUsuario('3. tornar admin', 'tornar_admin', 'tornar-admin', 'Tornar admin'),
  acaoDoUsuario('4. tirar o papel de admin', 'remover_admin', 'remover-admin', 'Tirar o papel de admin'),
  acaoDoUsuario('27. excluir um cadastro pendente', 'excluir_cadastro', 'excluir-cadastro', 'Excluir cadastro'),
  acaoDoAparelho(
    '5. encerrar a sessão de outro',
    rotaDeEncerrarSessao(idDoAparelho(1), ID),
    porId(`aparelho-encerrar-${idDoAparelho(1)}`),
  ),
  acaoDoAparelho(
    '6. encerrar todas as sessões de outro',
    rotaDeEncerrarTodas(ID),
    porId('aparelhos-encerrar-todas'),
  ),
  {
    nome: '7. salvar classificação',
    rota: rotaDaClassificacao(ID),
    abrir: async (resposta) => {
      const atual = detalhe({ cargo: cargoOuSetor(1, 'Tesoureiro') })
      const api = await usuarioAberto({ [rotaDaClassificacao(ID)]: resposta }, [], atual)
      return { api, botao: porNome('Salvar classificação') }
    },
  },
  {
    nome: '8. conceder acesso total',
    rota: rotaDoAcessoTotal(ID),
    abrir: async (resposta) => ({
      api: await usuarioAberto({ [rotaDoAcessoTotal(ID)]: resposta }),
      botao: porNome('Conceder acesso total'),
    }),
  },
  {
    nome: '9. revogar acesso total',
    rota: rotaDeRevogar(CONCEDIDA.id),
    abrir: async (resposta) => {
      const comTotal = detalhe({
        acesso_total: { concedido: true, concessao_id: CONCEDIDA.id },
        acoes: ['revogar_acesso_total'],
      })
      const api = await usuarioAberto({ [rotaDeRevogar(CONCEDIDA.id)]: resposta }, [], comTotal)
      return { api, botao: porNome('Revogar acesso total') }
    },
  },
  acaoDoConvite(
    '10. regenerar convite',
    rotaDeRegenerar(idDoConvite(1)),
    `convite-regenerar-${idDoConvite(1)}`,
  ),
  acaoDoConvite(
    '11. revogar convite',
    rotaDeRevogarConvite(idDoConvite(1)),
    `convite-revogar-${idDoConvite(1)}`,
  ),
  acaoDoItem('cargos', 'desativar', 'Desativar'),
  acaoDoItem('cargos', 'reativar', 'Reativar'),
  acaoDoItem('setores', 'desativar', 'Desativar'),
  acaoDoItem('setores', 'reativar', 'Reativar'),
  {
    nome: '14. conceder permissão',
    rota: CONCEDER,
    abrir: async (resposta) => {
      const api = apiDasConcessoes({ [CONCEDER]: resposta })
      await abrirPermissoes(api)
      await screen.findByText('Muda cores e escudo.')
      for (const [seletor, opcao] of [
        ['Permissão', 'Gerenciar a marca'],
        ['Cargo', 'Tesoureiro'],
      ]) {
        await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${seletor}, `) }))
        await fireEvent.press(await screen.findByRole('radio', { name: opcao }))
      }
      return { api, botao: porNome('Conceder') }
    },
  },
  {
    nome: '15. revogar permissão',
    rota: rotaDeRevogar(CONCEDIDA.id),
    abrir: async (resposta) => {
      const api = apiDasConcessoes({
        [CONCESSOES]: () => json(200, [CONCEDIDA]),
        [rotaDeRevogar(CONCEDIDA.id)]: resposta,
      })
      await abrirPermissoes(api)
      await screen.findByRole('button', { name: 'Revogar' })
      return { api, botao: porNome('Revogar') }
    },
  },
  acaoDeCatalogo(0),
  acaoDeCatalogo(1),
  acaoDeCatalogo(2),
  acaoDeCatalogo(3),
  acaoDeCatalogo(4),
  {
    nome: '19. marcar chave Pix como padrão',
    rota: rotaDaChavePix(ID_ATIVO, 'marcar-padrao'),
    abrir: async (resposta) => {
      const api = apiDosCatalogos({
        [CHAVES_PIX]: listaDe(chavePix(1)),
        [rotaDaChavePix(ID_ATIVO, 'marcar-padrao')]: resposta,
      })
      await abrirCatalogo(api, '/chaves-pix', 'Chaves Pix')
      await screen.findByText(/pix1@clube/)
      return { api, botao: porNome('Marcar padrão') }
    },
  },
  {
    nome: '20. restaurar a marca',
    rota: RESTAURAR_MARCA,
    abrir: async (resposta) => {
      const api = apiDaMarca({ [RESTAURAR_MARCA]: resposta })
      await abrirMarca(api)
      await screen.findByDisplayValue('#0A7D32')
      return { api, botao: porNome('Restaurar padrão') }
    },
  },
  {
    nome: '23. reativar uma chave Pix',
    rota: rotaDaChavePix(ID_ATIVO, 'reativar'),
    abrir: async (resposta) => {
      const api = apiDosCatalogos({
        [CHAVES_PIX]: listaDe(chavePix(1, { ativa: false })),
        [rotaDaChavePix(ID_ATIVO, 'reativar')]: resposta,
      })
      await abrirCatalogo(api, '/chaves-pix', 'Chaves Pix')
      await screen.findByText(/pix1@clube/)
      return { api, botao: porNome('Reativar') }
    },
  },
  {
    nome: '24. desativar um estilo do clube',
    rota: rotaDoEstilo(1, 'desativar'),
    abrir: async (resposta) => {
      const api = apiDosEstilos([estiloDaGestao(1)], { [rotaDoEstilo(1, 'desativar')]: resposta })
      await abrirEstilos(api)
      await screen.findByTestId(`estilo-${estiloDaGestao(1).id}`)
      return { api, botao: porNome('Desativar') }
    },
  },
  correcaoDaConta('25. corrigir o nome de um usuário', 'corrigir_nome', 'nome', {
    abrir: 'Corrigir nome',
    campo: 'Nome',
    valor: 'Diego de Lima',
    enviar: 'Salvar nome',
  }),
  correcaoDaConta('26. pedir a troca do e-mail de um usuário', 'trocar_email', 'trocar-email', {
    abrir: 'Trocar e-mail',
    campo: 'E-mail novo',
    valor: 'novo@example.org',
    enviar: 'Enviar o link',
  }),
  {
    nome: '21. salvar a edição de uma chave Pix',
    rota: rotaDaChavePix(ID_ATIVO, 'editar'),
    abrir: async (resposta) => {
      const api = await chavesAbertas(rotaDaChavePix(ID_ATIVO, 'editar'), resposta)
      await fireEvent.press(screen.getByRole('button', { name: 'Editar' }))
      return { api, botao: porNome('Salvar chave') }
    },
  },
  {
    nome: '22. cadastrar uma chave Pix como padrão',
    rota: CADASTRAR_CHAVE_PIX,
    abrir: async (resposta) => {
      const api = await chavesAbertas(CADASTRAR_CHAVE_PIX, resposta)
      await preencherChaveNova()
      await fireEvent.press(marcaDePadrao())
      return { api, botao: porNome('Cadastrar chave Pix') }
    },
  },
]

describe('cada ação sensível espera a confirmação do aparelho', () => {
  it.each(ACOES)('$nome: nenhum pedido sai antes dela', async ({ rota, abrir }) => {
    const alerta = espiarAlerta()
    const { api, botao } = await abrir(semRede)
    const responder = segurarConfirmacao()

    await fireEvent.press(botao())
    expect(pedidosDeConfirmacao).toHaveLength(0)
    await confirmarNoDialogo(alerta)
    expect(pedidosDeConfirmacao).toHaveLength(1)
    expect(quantos(api, rota)).toBe(0)

    await act(async () => responder())
    expect(quantos(api, rota)).toBe(1)
  })

  it.each(ACOES)('$nome: sem bloqueio de tela, é recusada', async ({ rota, abrir }) => {
    const alerta = espiarAlerta()
    definirNivel(NIVEL.NENHUM)
    const { api, botao } = await abrir(semConteudo)

    await fireEvent.press(botao())
    await confirmarNoDialogo(alerta)

    expect(await screen.findByText(SEM_BLOQUEIO)).toBeOnTheScreen()
    expect(quantos(api, rota)).toBe(0)
    expect(pedidosDeConfirmacao).toHaveLength(0)
    expect(screen.getByRole('alert')).toHaveTextContent(SEM_BLOQUEIO)
  })
})

describe('recusa, repetição e janela', () => {
  const tornarAdmin = ACOES[2]!

  it('cancelar o diálogo não pede confirmação nem envia', async () => {
    const alerta = espiarAlerta()
    const { api, botao } = await tornarAdmin.abrir(semConteudo)
    await fireEvent.press(botao())
    const botoes = alerta.mock.calls.at(-1)?.[2] as AlertButton[]
    await act(async () => botoes.find((b) => b.style === 'cancel')?.onPress?.())
    expect(pedidosDeConfirmacao).toHaveLength(0)
    expect(quantos(api, tornarAdmin.rota)).toBe(0)
  })

  it.each([
    ['user_cancel', CANCELADA],
    ['lockout', FALHOU],
  ])('%s não envia, não recarrega a lista e devolve o botão', async (erro, texto) => {
    const alerta = espiarAlerta()
    recusarConfirmacao(erro)
    const { api, botao } = await tornarAdmin.abrir(semConteudo)
    const listas = quantos(api, USUARIOS)

    await fireEvent.press(botao())
    await confirmarNoDialogo(alerta)

    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(quantos(api, tornarAdmin.rota)).toBe(0)
    expect(quantos(api, USUARIOS)).toBe(listas)
    expect(botao()).toBeEnabled()
  })

  it('o toque repetido com o prompt aberto não abre outro nem envia duas vezes', async () => {
    const alerta = espiarAlerta()
    const { api, botao } = await tornarAdmin.abrir(semRede)
    const responder = segurarConfirmacao()
    await fireEvent.press(botao())
    const confirmar = destrutivo(alerta)

    await act(async () => {
      confirmar()
      confirmar()
    })
    expect(botao()).toBeDisabled()
    expect(pedidosDeConfirmacao).toHaveLength(1)

    await act(async () => responder())
    expect(quantos(api, tornarAdmin.rota)).toBe(1)
  })

  it('a segunda ação dentro da janela mantém o diálogo e não pede de novo', async () => {
    const alerta = espiarAlerta()
    const { api, botao } = await tornarAdmin.abrir(semRede)

    await fireEvent.press(botao())
    await confirmarNoDialogo(alerta)
    await fireEvent.press(botao())
    await confirmarNoDialogo(alerta)

    expect(alerta).toHaveBeenCalledTimes(2)
    expect(pedidosDeConfirmacao).toHaveLength(1)
    expect(quantos(api, tornarAdmin.rota)).toBe(2)
  })

  it('a recusa some quando a tentativa seguinte é confirmada', async () => {
    const alerta = espiarAlerta()
    recusarConfirmacao('user_cancel')
    const { botao } = await tornarAdmin.abrir(semRede)
    await fireEvent.press(botao())
    await confirmarNoDialogo(alerta)
    await screen.findByText(CANCELADA)

    segurarConfirmacao()
    await fireEvent.press(botao())
    await confirmarNoDialogo(alerta)
    expect(screen.queryByText(CANCELADA)).toBeNull()
  })
})

describe('chave Pix: o que muda o destino do dinheiro', () => {
  const salvar = ACOES.at(-2)!
  const cadastrarPadrao = ACOES.at(-1)!
  const DIALOGOS = [
    {
      acao: salvar,
      titulo: 'Salvar',
      texto: 'As próximas cobranças com esta chave usam os dados novos. Confira a chave e o recebedor.',
    },
    {
      acao: cadastrarPadrao,
      titulo: 'Cadastrar chave Pix',
      texto:
        'Ela passa a ser a chave padrão, e as próximas cobranças a usam. Confira a chave e o recebedor.',
    },
  ]
  const digitado = () => screen.getAllByLabelText('Chave').map((campo) => campo.props.value)

  it.each(DIALOGOS)('$acao.nome: o diálogo diz o efeito', async ({ acao, titulo, texto }) => {
    const alerta = espiarAlerta()
    const { botao } = await acao.abrir(semRede)

    await fireEvent.press(botao())

    const [tituloDoAlerta, mensagem, botoes] = alerta.mock.calls.at(-1) ?? []
    expect(tituloDoAlerta).toBe(titulo)
    expect(mensagem).toBe(texto)
    expect(botoes?.map((b) => b.text)).toEqual(['Cancelar', titulo])
  })

  it.each(DIALOGOS)('$acao.nome: cancelar mantém o que foi digitado', async ({ acao }) => {
    const alerta = espiarAlerta()
    const { api, botao } = await acao.abrir(semConteudo)
    const antes = digitado()

    await fireEvent.press(botao())
    const botoes = alerta.mock.calls.at(-1)?.[2] as AlertButton[]
    await act(async () => botoes.find((b) => b.style === 'cancel')?.onPress?.())
    expect(pedidosDeConfirmacao).toHaveLength(0)

    recusarConfirmacao('user_cancel')
    await fireEvent.press(botao())
    await confirmarNoDialogo(alerta)

    expect(await screen.findByText(CANCELADA)).toBeOnTheScreen()
    expect(quantos(api, acao.rota)).toBe(0)
    expect(digitado()).toEqual(antes)
    expect(botao()).toBeEnabled()
  })

  it('cadastrar sem marcar como padrão também pede o diálogo e a confirmação do aparelho', async () => {
    const alerta = espiarAlerta()
    const api = await chavesAbertas(CADASTRAR_CHAVE_PIX, semRede)
    await preencherChaveNova()

    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar chave Pix' }))

    expect(quantos(api, CADASTRAR_CHAVE_PIX)).toBe(0)
    expect(alerta.mock.calls.at(-1)?.[1]).toBe(
      'A chave passa a poder ser escolhida em cobranças e recorrências. Confira a chave e o recebedor.',
    )

    await confirmarNoDialogo(alerta)

    expect(pedidosDeConfirmacao).toHaveLength(1)
    expect(quantos(api, CADASTRAR_CHAVE_PIX)).toBe(1)
  })

  it('reativar: o diálogo diz o efeito', async () => {
    const alerta = espiarAlerta()
    const { botao } = await ACOES.find((acao) => acao.nome.startsWith('23.'))!.abrir(semRede)

    await fireEvent.press(botao())

    const [titulo, mensagem, botoes] = alerta.mock.calls.at(-1) ?? []
    expect(titulo).toBe('Reativar')
    expect(mensagem).toBe(
      'A chave volta a poder ser escolhida, e as recorrências paradas por ela voltam a gerar cobranças.',
    )
    expect(botoes?.map((b) => b.text)).toEqual(['Cancelar', 'Reativar'])
  })
})
