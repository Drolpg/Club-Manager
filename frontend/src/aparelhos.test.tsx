import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { ADMIN, DIRETOR, SEM_GOOGLE, erro, simularApi, type Chamada } from './test/api'

const RESUMO = { 'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null } }

const PERFIL = {
  dados: {
    id: 'u-1',
    nome: 'Bia Diretora',
    nome_de_usuario: 'bia',
    email: 'bia@exemplo.com',
    telefone: '11988887777',
    ativo: true,
    admin: false,
    cadastrado_em: '2026-11-01T10:00:00-03:00',
    cargo: 'Diretor',
    setores: [],
  },
  cobrancas: { itens: [], tem_mais: false },
  eventos: { itens: [], tem_mais: false },
  notificacoes: { nao_lidas: 0 },
}

function sessao(id: string, modelo: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    modelo,
    plataforma: 'ANDROID',
    criada_em: '2026-12-01T08:15:00-03:00',
    ultimo_uso_em: '2026-12-10T23:45:00-03:00',
    atual: false,
    ...extra,
  }
}

const SESSOES = [sessao('s-1', 'Modelo Um'), sessao('s-2', 'Modelo Dois')]

function abrir(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

/** Só os pedidos de sessões do aplicativo, como "MÉTODO /caminho". */
function pedidos(chamadas: Chamada[]) {
  return chamadas
    .filter((c) => c.caminho.includes('sessoes-do-aplicativo'))
    .map((c) => `${c.metodo} ${c.caminho}`)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

const TELAS = [
  {
    tela: 'detalhe do usuário',
    caminho: '/admin/usuarios/u-1',
    base: '/acesso/usuarios/u-1/sessoes-do-aplicativo/',
    botaoDeTodas: 'Encerrar todas',
    textoDeTodas: 'Todos os aparelhos de Bia Diretora precisarão entrar de novo.',
    rotas: {
      'GET /acesso/sessao/': { usuario: ADMIN },
      'GET /permissoes/usuarios/u-1/': { cargo: null, setores: [], permissoes: [] },
      'GET /permissoes/cargos/': [],
      'GET /permissoes/setores/': [],
      'GET /acesso/usuarios/': [ADMIN, DIRETOR],
      'GET /permissoes/concessoes/': [],
      'GET /acesso/usuarios/u-1/historico/': [],
      ...SEM_GOOGLE,
      ...RESUMO,
    },
  },
  {
    tela: 'meu perfil',
    caminho: '/perfil',
    base: '/acesso/sessoes-do-aplicativo/',
    botaoDeTodas: 'Sair de todos os aparelhos',
    textoDeTodas: 'Todos os seus aparelhos com o app precisarão entrar de novo. O site continua aberto.',
    rotas: {
      'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
      'GET /permissoes/minhas/': { cargo: null, setores: [], permissoes: [] },
      'GET /relatorios/perfil/': PERFIL,
      ...SEM_GOOGLE,
      ...RESUMO,
    },
  },
]

describe.each(TELAS)('aparelhos em $tela', ({ caminho, base, botaoDeTodas, textoDeTodas, rotas }) => {
  async function verAparelhos() {
    const cartao = await screen.findByRole('region', { name: 'Aparelhos' })
    await userEvent.click(within(cartao).getByRole('button', { name: 'Ver aparelhos' }))
    return cartao
  }

  async function itens(cartao: HTMLElement) {
    const lista = await within(cartao).findByRole('list')
    return within(lista).getAllByRole('listitem')
  }

  it('só pede a lista ao tocar em "Ver aparelhos"', async () => {
    const chamadas = simularApi({ ...rotas, [`GET ${base}`]: SESSOES })
    abrir(caminho)

    await screen.findByRole('button', { name: 'Ver aparelhos' })
    expect(pedidos(chamadas)).toEqual([])

    const cartao = await verAparelhos()
    const [primeiro, segundo] = await itens(cartao)
    expect(primeiro).toHaveTextContent('Modelo Um')
    expect(primeiro).toHaveTextContent('Android')
    expect(primeiro).toHaveTextContent('Entrou em 01/12/2026 às 08:15')
    expect(primeiro).toHaveTextContent('Último uso em 10/12/2026 às 23:45')
    expect(segundo).toHaveTextContent('Modelo Dois')
    expect(within(cartao).getByRole('button', { name: botaoDeTodas })).toBeInTheDocument()
    expect(pedidos(chamadas)).toEqual([`GET ${base}`])
  })

  it('encerra um aparelho depois da confirmação e recarrega a lista', async () => {
    let lista = SESSOES
    const chamadas = simularApi({
      ...rotas,
      [`GET ${base}`]: () => lista,
      [`POST ${base}s-2/encerrar/`]: () => {
        lista = [SESSOES[0]]
        return [204, null]
      },
    })
    abrir(caminho)
    const cartao = await verAparelhos()
    const [, segundo] = await itens(cartao)

    await userEvent.click(within(segundo).getByRole('button', { name: 'Encerrar' }))
    const confirmacao = screen.getByRole('dialog')
    expect(confirmacao).toHaveTextContent('O aparelho precisará entrar de novo.')
    expect(pedidos(chamadas)).toEqual([`GET ${base}`])
    await userEvent.click(within(confirmacao).getByRole('button', { name: 'Encerrar' }))

    await waitFor(() => expect(within(cartao).queryByText(/Modelo Dois/)).not.toBeInTheDocument())
    expect(within(cartao).getByText(/Modelo Um/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(pedidos(chamadas)).toEqual([`GET ${base}`, `POST ${base}s-2/encerrar/`, `GET ${base}`])
  })

  it('encerra todos depois da confirmação e mostra a lista vazia', async () => {
    let lista = SESSOES
    const chamadas = simularApi({
      ...rotas,
      [`GET ${base}`]: () => lista,
      [`POST ${base}encerrar-todas/`]: () => {
        lista = []
        return { encerradas: 2 }
      },
    })
    abrir(caminho)
    const cartao = await verAparelhos()

    await userEvent.click(await within(cartao).findByRole('button', { name: botaoDeTodas }))
    const confirmacao = screen.getByRole('dialog')
    expect(confirmacao).toHaveTextContent(textoDeTodas)
    await userEvent.click(within(confirmacao).getByRole('button', { name: botaoDeTodas }))

    expect(await within(cartao).findByText('Nenhum aparelho com sessão ativa.')).toBeInTheDocument()
    expect(within(cartao).queryByRole('button', { name: botaoDeTodas })).not.toBeInTheDocument()
    expect(pedidos(chamadas)).toEqual([`GET ${base}`, `POST ${base}encerrar-todas/`, `GET ${base}`])
  })

  it('"Cancelar" não envia nada, nem em um nem em todos', async () => {
    const chamadas = simularApi({ ...rotas, [`GET ${base}`]: SESSOES })
    abrir(caminho)
    const cartao = await verAparelhos()
    const [primeiro] = await itens(cartao)

    for (const botao of [
      within(primeiro).getByRole('button', { name: 'Encerrar' }),
      within(cartao).getByRole('button', { name: botaoDeTodas }),
    ]) {
      await userEvent.click(botao)
      await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    }

    expect(pedidos(chamadas)).toEqual([`GET ${base}`])
  })

  it('mostra o texto de lista vazia', async () => {
    simularApi({ ...rotas, [`GET ${base}`]: [] })
    abrir(caminho)

    const cartao = await verAparelhos()

    expect(await within(cartao).findByText('Nenhum aparelho com sessão ativa.')).toBeInTheDocument()
    expect(within(cartao).queryByRole('button', { name: botaoDeTodas })).not.toBeInTheDocument()
  })

  it('mostra o erro da consulta dentro do cartão e deixa tentar de novo', async () => {
    let resposta: unknown = erro(403, 'PERMISSION_DENIED')
    simularApi({ ...rotas, [`GET ${base}`]: () => resposta })
    abrir(caminho)

    const cartao = await verAparelhos()
    expect(await within(cartao).findByRole('alert')).toHaveTextContent(
      'Você não tem permissão para fazer isso.',
    )

    resposta = SESSOES
    await userEvent.click(within(cartao).getByRole('button', { name: 'Ver aparelhos' }))

    expect(await within(cartao).findByText(/Modelo Um/)).toBeInTheDocument()
    expect(within(cartao).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('mostra o erro do encerramento dentro do cartão e mantém a lista', async () => {
    simularApi({
      ...rotas,
      [`GET ${base}`]: SESSOES,
      [`POST ${base}s-1/encerrar/`]: erro(404, 'NOT_FOUND'),
    })
    abrir(caminho)
    const cartao = await verAparelhos()
    const [primeiro] = await itens(cartao)

    await userEvent.click(within(primeiro).getByRole('button', { name: 'Encerrar' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Encerrar' }))

    expect(await within(cartao).findByRole('alert')).toHaveTextContent('Não encontrado.')
    expect(within(cartao).getByText(/Modelo Um/)).toBeInTheDocument()
  })
})

describe('perfil de outro usuário', () => {
  it('não tem o cartão de aparelhos', async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: ADMIN },
      'GET /relatorios/perfil/u-1/': { ...PERFIL, notificacoes: undefined },
      ...SEM_GOOGLE,
      ...RESUMO,
    })

    abrir('/admin/usuarios/u-1/perfil')

    await screen.findByRole('region', { name: 'Dados' })
    expect(screen.queryByRole('region', { name: 'Aparelhos' })).not.toBeInTheDocument()
  })
})
