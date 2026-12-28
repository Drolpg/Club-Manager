import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { abrir } from './test/abrir'
import { ADMIN, DIRETOR, erro, simularApi } from './test/api'
import { AGORA, COMO_ADMIN, MENSALIDADE } from './test/dados'
import { segurar } from './test/segurar'

// RF-012, RF-017, RF-020, RF-023, RF-047: a ação sensível do admin só sai depois de confirmada, como no app.

const TESOUREIRO = { id: 'ca-1', nome: 'Tesoureiro', ativo: true }
const SECRETARIO = { id: 'ca-2', nome: 'Secretário', ativo: true }
const FUTEBOL = { id: 's-1', nome: 'Futebol', ativo: true }
const MARCA = { codigo: 'marca.gerenciar', nome: 'Gerenciar a marca', descricao: 'Muda cores e escudo.' }

const PIX = {
  id: 'pix-1',
  tipo: 'EMAIL',
  chave: 'pix@clube.org.br',
  nome_recebedor: 'CLUBE ATLETICO',
  cidade: 'SAO PAULO',
  padrao: false,
  ativa: true,
  criada_em: AGORA,
}

function concessao(permissao: string, alvo_tipo: string, alvo: { id: string; nome: string }) {
  return { id: 'co-1', permissao, alvo_tipo, alvo, concedida_em: AGORA, revogada_em: null }
}

const usuarios = (extra: Record<string, unknown> = {}) => ({
  'GET /acesso/usuarios/': [ADMIN, { ...DIRETOR, ...extra }],
})

const CONVITES = {
  'GET /acesso/convites/': [
    {
      id: 'cv-1',
      situacao: 'ATIVO',
      gerado_por: { id: 'u-0', nome: 'Ana Admin' },
      gerado_em: AGORA,
      expira_em: AGORA,
      usado_em: null,
      revogado_em: null,
    },
  ],
}

function doUsuario(extras: Record<string, unknown> = {}) {
  return {
    ...usuarios(),
    'GET /permissoes/usuarios/u-1/': { cargo: TESOUREIRO, setores: [], permissoes: [] },
    'GET /permissoes/cargos/': [TESOUREIRO, SECRETARIO],
    'GET /permissoes/setores/': [FUTEBOL],
    'GET /permissoes/concessoes/': [],
    'GET /acesso/usuarios/u-1/historico/': [],
    ...extras,
  }
}

const dasPermissoes = (concessoes: unknown[]) => ({
  ...usuarios(),
  'GET /permissoes/catalogo/': [MARCA],
  'GET /permissoes/concessoes/': concessoes,
  'GET /permissoes/cargos/': [TESOUREIRO],
  'GET /permissoes/setores/': [FUTEBOL],
})

const doFinanceiro = (chaves: unknown[], categorias: unknown[] = []) => ({
  'GET /financeiro/categorias/?todas=1': categorias,
  'GET /financeiro/chaves-pix/?todas=1': chaves,
})

const APARELHOS = {
  'GET /acesso/usuarios/u-1/sessoes-do-aplicativo/': [
    {
      id: 's-1',
      plataforma: 'ANDROID',
      modelo: 'Modelo Um',
      criada_em: AGORA,
      ultimo_uso_em: AGORA,
      atual: false,
    },
  ],
}

async function verAparelhos(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: 'Ver aparelhos' }))
}

async function escolher(user: UserEvent, rotulo: string, valor: string) {
  await user.selectOptions(await screen.findByLabelText(rotulo), valor)
}

async function chaveNova(user: UserEvent) {
  const formulario = within(await screen.findByRole('form', { name: 'Nova chave Pix' }))
  await user.type(formulario.getByLabelText('Chave'), 'nova@clube.org.br')
  await user.type(formulario.getByLabelText('Nome do recebedor'), 'Clube')
  await user.type(formulario.getByLabelText('Cidade'), 'Santos')
}

interface Caso {
  nome: string
  caminho: string
  rotas: Record<string, unknown>
  /** O que se preenche antes de tocar no botão. */
  antes?: (user: UserEvent) => Promise<void>
  botao: string
  /** O nome da ação no diálogo, quando não é o do botão. */
  rotulo?: string
  texto: string
  envio: string
  corpo?: unknown
  digitado?: () => HTMLElement
  valor?: string
}

const CASOS: Caso[] = [
  {
    nome: 'desativar usuário',
    caminho: '/admin/usuarios',
    rotas: usuarios(),
    botao: 'Desativar',
    texto: 'Bia Diretora perde o acesso agora, no site e no app, e sai de todos os aparelhos.',
    envio: 'POST /acesso/usuarios/u-1/desativar/',
  },
  {
    nome: 'reativar usuário',
    caminho: '/admin/usuarios',
    rotas: usuarios({ situacao: 'INATIVO' }),
    botao: 'Reativar',
    texto: 'Bia Diretora volta a poder entrar.',
    envio: 'POST /acesso/usuarios/u-1/reativar/',
  },
  {
    nome: 'tornar admin',
    caminho: '/admin/usuarios',
    rotas: usuarios(),
    botao: 'Tornar admin',
    texto: 'Bia Diretora passa a poder tudo no sistema, inclusive gerenciar usuários e permissões.',
    envio: 'POST /acesso/usuarios/u-1/tornar-admin/',
  },
  {
    nome: 'tirar o papel de admin',
    caminho: '/admin/usuarios',
    rotas: usuarios({ admin: true }),
    botao: 'Tirar o papel de admin',
    texto: 'Bia Diretora deixa de ser admin agora.',
    envio: 'POST /acesso/usuarios/u-1/remover-admin/',
  },
  {
    nome: 'regenerar convite',
    caminho: '/admin/convites',
    rotas: CONVITES,
    botao: 'Regenerar',
    texto: 'O link atual deixa de funcionar e um novo é criado, com 24 horas.',
    envio: 'POST /acesso/convites/cv-1/regenerar/',
  },
  {
    nome: 'revogar convite',
    caminho: '/admin/convites',
    rotas: CONVITES,
    botao: 'Revogar',
    texto: 'O link deixa de funcionar.',
    envio: 'POST /acesso/convites/cv-1/revogar/',
  },
  {
    nome: 'classificar',
    caminho: '/admin/usuarios/u-1',
    rotas: doUsuario(),
    antes: (user) => escolher(user, 'Cargo', 'ca-2'),
    botao: 'Salvar classificação',
    texto: 'A classificação de Bia Diretora passa a valer na hora. A pessoa é notificada.',
    envio: 'PUT /permissoes/usuarios/u-1/classificacao/',
    corpo: { cargo_id: 'ca-2', setor_ids: [] },
    digitado: () => screen.getByLabelText('Cargo'),
    valor: 'ca-2',
  },
  {
    nome: 'tirar o cargo',
    caminho: '/admin/usuarios/u-1',
    rotas: doUsuario(),
    antes: (user) => escolher(user, 'Cargo', ''),
    botao: 'Salvar classificação',
    texto: 'Bia Diretora fica sem cargo e sem setores, volta ao dashboard básico. A pessoa é notificada.',
    envio: 'PUT /permissoes/usuarios/u-1/classificacao/',
    corpo: { cargo_id: null, setor_ids: [] },
    digitado: () => screen.getByLabelText('Cargo'),
    valor: '',
  },
  {
    nome: 'conceder acesso total',
    caminho: '/admin/usuarios/u-1',
    rotas: doUsuario(),
    botao: 'Conceder acesso total',
    texto:
      'Bia Diretora passa a ter todas as permissões do catálogo, menos auto-aprovação e a administração do ' +
      'sistema. A pessoa é notificada.',
    envio: 'POST /permissoes/concessoes/',
    corpo: { permissao: 'acesso.total', alvo_tipo: 'USUARIO', alvo_id: 'u-1' },
  },
  {
    nome: 'revogar acesso total',
    caminho: '/admin/usuarios/u-1',
    rotas: doUsuario({ 'GET /permissoes/concessoes/': [concessao('acesso.total', 'USUARIO', DIRETOR)] }),
    botao: 'Revogar acesso total',
    texto: 'Bia Diretora perde na hora as permissões vindas do acesso total. A pessoa é notificada.',
    envio: 'POST /permissoes/concessoes/co-1/revogar/',
  },
  {
    nome: 'encerrar um aparelho',
    caminho: '/admin/usuarios/u-1',
    rotas: doUsuario(APARELHOS),
    antes: verAparelhos,
    botao: 'Encerrar',
    texto: 'O aparelho precisará entrar de novo.',
    envio: 'POST /acesso/usuarios/u-1/sessoes-do-aplicativo/s-1/encerrar/',
  },
  {
    nome: 'encerrar todos os aparelhos',
    caminho: '/admin/usuarios/u-1',
    rotas: doUsuario(APARELHOS),
    antes: verAparelhos,
    botao: 'Encerrar todas',
    texto: 'Todos os aparelhos de Bia Diretora precisarão entrar de novo.',
    envio: 'POST /acesso/usuarios/u-1/sessoes-do-aplicativo/encerrar-todas/',
  },
  {
    nome: 'desativar cargo',
    caminho: '/admin/cargos',
    rotas: { 'GET /permissoes/cargos/': [TESOUREIRO] },
    botao: 'Desativar',
    texto: 'O cargo Tesoureiro sai das opções de classificação e deixa de conceder permissões.',
    envio: 'POST /permissoes/cargos/ca-1/desativar/',
  },
  {
    nome: 'reativar setor',
    caminho: '/admin/setores',
    rotas: { 'GET /permissoes/setores/': [{ ...FUTEBOL, ativo: false }] },
    botao: 'Reativar',
    texto: 'O setor Futebol volta a aparecer nas opções e as concessões ligadas a ele voltam a valer.',
    envio: 'POST /permissoes/setores/s-1/reativar/',
  },
  {
    nome: 'conceder permissão',
    caminho: '/admin/permissoes',
    rotas: dasPermissoes([]),
    antes: async (user) => {
      await escolher(user, 'Permissão', 'marca.gerenciar')
      await escolher(user, 'Cargo', 'ca-1')
    },
    botao: 'Conceder',
    texto: 'Conceder "Gerenciar a marca" a Tesoureiro?',
    envio: 'POST /permissoes/concessoes/',
    corpo: { permissao: 'marca.gerenciar', alvo_tipo: 'CARGO', alvo_id: 'ca-1' },
    digitado: () => screen.getByLabelText('Permissão'),
    valor: 'marca.gerenciar',
  },
  {
    nome: 'revogar permissão',
    caminho: '/admin/permissoes',
    rotas: dasPermissoes([concessao('marca.gerenciar', 'CARGO', TESOUREIRO)]),
    botao: 'Revogar',
    texto: 'Quem só tinha "Gerenciar a marca" por esta concessão perde a permissão na hora.',
    envio: 'POST /permissoes/concessoes/co-1/revogar/',
  },
  {
    nome: 'desativar motivo',
    caminho: '/admin/motivos',
    rotas: {
      'GET /aprovacoes/tipos-de-decisao/': [{ codigo: 'solicitacao.aprovar', nome: 'Aprovar solicitação' }],
      'GET /aprovacoes/motivos/?todos=1': [
        { id: 'm-1', tipo_de_decisao: 'solicitacao.aprovar', texto: 'Cabe no orçamento', ativo: true },
      ],
    },
    botao: 'Desativar',
    texto:
      'Este motivo deixa de aparecer nas novas decisões. Decisões já registradas mantêm o texto original.',
    envio: 'POST /aprovacoes/motivos/m-1/desativar/',
  },
  {
    nome: 'desativar categoria financeira',
    caminho: '/configuracao/financeiro',
    rotas: doFinanceiro([], [MENSALIDADE]),
    botao: 'Desativar',
    texto:
      'A categoria "Mensalidade" sai das opções para novos lançamentos. ' +
      'Os registros antigos mantêm a categoria.',
    envio: 'POST /financeiro/categorias/cat-1/desativar/',
  },
  {
    nome: 'desativar categoria de evento',
    caminho: '/admin/categorias-de-evento',
    rotas: { 'GET /eventos/categorias/?todas=1': [{ id: 'cat-1', nome: 'Jogo', ativa: true }] },
    botao: 'Desativar',
    texto: 'A categoria "Jogo" sai das opções para novos eventos. Eventos antigos mantêm a categoria.',
    envio: 'POST /eventos/categorias/cat-1/desativar/',
  },
  {
    nome: 'desativar categoria de documento',
    caminho: '/admin/categorias-de-documento',
    rotas: { 'GET /comunicacao/categorias/?todas=1': [{ id: 'cat-1', nome: 'Atas', ativa: true }] },
    botao: 'Desativar',
    texto: 'A categoria "Atas" sai das opções para novos documentos. Documentos antigos mantêm a categoria.',
    envio: 'POST /comunicacao/categorias/cat-1/desativar/',
  },
  {
    nome: 'desativar chave Pix',
    caminho: '/configuracao/financeiro',
    rotas: doFinanceiro([PIX]),
    botao: 'Desativar',
    texto: 'Esta chave deixa de aparecer nas novas cobranças. Cobranças já emitidas mantêm a chave gravada.',
    envio: 'POST /financeiro/chaves-pix/pix-1/desativar/',
  },
  {
    nome: 'desativar a chave Pix padrão',
    caminho: '/configuracao/financeiro',
    rotas: doFinanceiro([{ ...PIX, padrao: true }]),
    botao: 'Desativar',
    texto:
      'Esta chave deixa de ser a padrão e sai das novas cobranças. ' +
      'Cobranças já emitidas mantêm a chave gravada.',
    envio: 'POST /financeiro/chaves-pix/pix-1/desativar/',
  },
  {
    nome: 'reativar chave Pix',
    caminho: '/configuracao/financeiro',
    rotas: doFinanceiro([{ ...PIX, ativa: false }]),
    botao: 'Reativar',
    texto: 'A chave volta a poder ser escolhida, e as recorrências paradas por ela voltam a gerar cobranças.',
    envio: 'POST /financeiro/chaves-pix/pix-1/reativar/',
  },
  {
    nome: 'marcar chave Pix como padrão',
    caminho: '/configuracao/financeiro',
    rotas: doFinanceiro([PIX]),
    botao: 'Marcar padrão',
    texto: 'Esta chave passa a ser usada por padrão nas novas cobranças, no lugar da chave padrão atual.',
    envio: 'POST /financeiro/chaves-pix/pix-1/marcar-padrao/',
  },
  {
    nome: 'editar chave Pix',
    caminho: '/configuracao/financeiro',
    rotas: doFinanceiro([PIX]),
    antes: async (user) => {
      await user.click(await screen.findByRole('button', { name: 'Editar' }))
      const cidade = screen.getByDisplayValue('SAO PAULO')
      await user.clear(cidade)
      await user.type(cidade, 'Santos')
    },
    botao: 'Salvar chave',
    rotulo: 'Salvar',
    texto: 'As próximas cobranças com esta chave usam os dados novos. Confira a chave e o recebedor.',
    envio: 'POST /financeiro/chaves-pix/pix-1/editar/',
    corpo: { tipo: 'EMAIL', chave: 'pix@clube.org.br', nome_recebedor: 'CLUBE ATLETICO', cidade: 'Santos' },
    digitado: () => screen.getByDisplayValue('Santos'),
    valor: 'Santos',
  },
  {
    nome: 'cadastrar chave Pix',
    caminho: '/configuracao/financeiro',
    rotas: doFinanceiro([]),
    antes: chaveNova,
    botao: 'Cadastrar chave Pix',
    texto: 'A chave passa a poder ser escolhida em cobranças e recorrências. Confira a chave e o recebedor.',
    envio: 'POST /financeiro/chaves-pix/',
    corpo: {
      tipo: 'EMAIL',
      chave: 'nova@clube.org.br',
      nome_recebedor: 'Clube',
      cidade: 'Santos',
      padrao: false,
    },
    digitado: () => screen.getByLabelText('Chave'),
    valor: 'nova@clube.org.br',
  },
  {
    nome: 'cadastrar chave Pix como padrão',
    caminho: '/configuracao/financeiro',
    rotas: doFinanceiro([]),
    antes: async (user) => {
      await chaveNova(user)
      await user.click(screen.getByRole('checkbox', { name: 'Definir como chave padrão' }))
    },
    botao: 'Cadastrar chave Pix',
    texto: 'Ela passa a ser a chave padrão, e as próximas cobranças a usam. Confira a chave e o recebedor.',
    envio: 'POST /financeiro/chaves-pix/',
    corpo: {
      tipo: 'EMAIL',
      chave: 'nova@clube.org.br',
      nome_recebedor: 'Clube',
      cidade: 'Santos',
      padrao: true,
    },
    digitado: () => screen.getByLabelText('Chave'),
    valor: 'nova@clube.org.br',
  },
  {
    nome: 'restaurar a marca',
    caminho: '/admin/marca',
    rotas: {
      'GET /marca/': MARCA_PADRAO_NEUTRA,
      'GET /marca/historico/?limite=20': { itens: [], tem_mais: false },
    },
    antes: async (user) => {
      const campo = await screen.findByLabelText('Justificativa da restauração (opcional)')
      await user.type(campo, 'Fim da campanha')
    },
    botao: 'Restaurar padrão',
    texto:
      'Nome, cores e tema padrão voltam ao neutro e o escudo, o símbolo e os ícones atuais são ' +
      'desvinculados. Os registros continuam na auditoria. Os estilos do clube não mudam.',
    envio: 'POST /marca/restaurar/',
    corpo: { justificativa: 'Fim da campanha' },
    digitado: () => screen.getByLabelText('Justificativa da restauração (opcional)'),
    valor: 'Fim da campanha',
  },
]

async function abrirDialogo(caso: Caso) {
  const chamadas = simularApi({
    ...COMO_ADMIN,
    ...caso.rotas,
    [caso.envio]: erro(500, 'INTERNAL_ERROR', 'falhou'),
  })
  const { soltar } = segurar(caso.envio)
  const user = userEvent.setup()
  abrir(caso.caminho)
  await caso.antes?.(user)
  const botao = await screen.findByRole('button', { name: caso.botao })
  await user.click(botao)
  const envios = () => chamadas.filter((c) => c.metodo !== 'GET')
  return { user, botao, envios, soltar, dialogo: screen.getByRole('dialog') }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('confirmação das ações do admin', () => {
  it.each(CASOS)('$nome: diz o efeito, e cancelar não envia nem apaga o digitado', async (caso) => {
    const { user, botao, envios, dialogo } = await abrirDialogo(caso)

    expect(dialogo).toHaveAccessibleName(caso.rotulo ?? caso.botao)
    expect(within(dialogo).getByText(caso.texto)).toBeInTheDocument()
    expect(envios()).toEqual([])
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(envios()).toEqual([])
    expect(botao).toHaveFocus()
    if (caso.digitado) expect(caso.digitado()).toHaveValue(caso.valor)
  })

  it.each(CASOS)('$nome: confirmar com clique duplo envia uma vez', async (caso) => {
    const { envios, soltar, dialogo } = await abrirDialogo(caso)
    const confirmar = within(dialogo).getByRole('button', { name: caso.rotulo ?? caso.botao })

    await act(async () => {
      confirmar.click()
      confirmar.click()
    })

    expect(envios().map((c) => `${c.metodo} ${c.caminho}`)).toEqual([caso.envio])
    if (caso.corpo) expect(envios()[0].corpo).toEqual(caso.corpo)
    expect(confirmar).toBeDisabled()

    // A recusa aparece na tela, com o diálogo fechado e o que foi digitado no lugar.
    await act(async () => soltar())
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    if (caso.digitado) expect(caso.digitado()).toHaveValue(caso.valor)
  })
})
