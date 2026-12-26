import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { DIRETOR, SEM_GOOGLE, erro, simularApi } from './test/api'
import {
  AGORA,
  COMO_ADMIN,
  MENSALIDADE,
  VAZIA,
  detalheDaCobranca,
  detalheDaSaida,
} from './test/dados'

// A lista que não carregou é diferente da lista vazia: a tela diz que falhou e deixa tentar de novo.

const FALHOU = erro(500, 'INTERNAL_ERROR')

function semRede(): never {
  throw new TypeError('Failed to fetch')
}

/** Falha na primeira vez e responde depois. */
function depoisDeFalhar(resposta: unknown, falha: unknown = FALHOU) {
  let vezes = 0
  return () => {
    vezes += 1
    if (vezes > 1) return resposta
    return falha === semRede ? semRede() : falha
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('motivos de decisão', () => {
  const motivo = (tipo: string) => [{ id: 'm-1', tipo_de_decisao: tipo, texto: 'Conferido', ativo: true }]
  const ENTRADA = {
    id: 'ent-1',
    categoria_id: 'cat-1',
    categoria_nome: 'Diversos',
    valor: '80.00',
    data: '2026-11-10',
    origem: 'Rifa',
    evidencia_texto: '',
    comprovante_disponivel: false,
    situacao: 'EM_VALIDACAO',
    saida_id: null,
    estorno: null,
    acoes: ['validar'],
  }

  it.each([
    {
      nome: 'cobrança',
      caminho: '/cobrancas/c-1',
      acao: 'Validar pagamento',
      tipo: 'financeiro.pagamento_validar',
      rotas: {
        'GET /financeiro/cobrancas/c-1/': detalheDaCobranca('c-1', { acoes: ['validar_pagamento'] }),
        'GET /financeiro/cobrancas/c-1/historico/': [],
      },
    },
    {
      nome: 'saída',
      caminho: '/saidas/s-1',
      acao: 'Estornar',
      tipo: 'financeiro.estornar',
      rotas: {
        'GET /financeiro/saidas/s-1/': detalheDaSaida('s-1', { acoes: ['estornar'] }),
        'GET /financeiro/saidas/s-1/historico/': [],
      },
    },
    {
      nome: 'entrada',
      caminho: '/entradas',
      acao: 'Validar',
      tipo: 'financeiro.entrada_validar',
      rotas: {
        'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
        'GET /financeiro/entradas/resumo/': { total: '0.00', quantidade: 0 },
        'GET /financeiro/entradas/?limite=20': { itens: [ENTRADA], tem_mais: false },
      },
    },
  ])('$nome: a falha aparece e a nova tentativa traz os motivos', async ({ caminho, acao, tipo, rotas }) => {
    simularApi({
      ...COMO_ADMIN,
      ...rotas,
      [`GET /aprovacoes/motivos/?tipo_de_decisao=${tipo}`]: depoisDeFalhar(motivo(tipo)),
    })
    const user = userEvent.setup()
    abrir(caminho)
    await user.click(await screen.findByRole('button', { name: acao }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os motivos.')
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByRole('option', { name: 'Conferido' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('listas da cobrança nova', () => {
  it('diz o que não carregou, avisa da chave Pix e recarrega', async () => {
    const PIX = {
      id: 'pix-1',
      tipo: 'EMAIL',
      chave: 'pix@clube.org.br',
      nome_recebedor: 'CLUBE',
      cidade: 'SAO PAULO',
      padrao: true,
      ativa: true,
      criada_em: AGORA,
    }
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?natureza=ENTRADA': depoisDeFalhar([MENSALIDADE]),
      'GET /financeiro/chaves-pix/': depoisDeFalhar([PIX]),
      'GET /financeiro/pessoas/?finalidade=devedor': depoisDeFalhar([DIRETOR]),
      'GET /financeiro/cobrancas/?limite=20': VAZIA,
    })
    const user = userEvent.setup()
    abrir('/cobrancas')

    const aviso = await screen.findByRole('alert')
    await waitFor(() => expect(aviso).toHaveTextContent('categorias, chaves Pix, diretores'))
    expect(aviso).toHaveTextContent('Sem as chaves Pix, a cobrança sai com a chave padrão do clube.')
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    const formulario = within(screen.getByRole('form', { name: 'Nova cobrança avulsa' }))
    expect(await formulario.findByRole('option', { name: 'pix@clube.org.br' })).toBeInTheDocument()
    expect(formulario.getByRole('option', { name: 'Mensalidade' })).toBeInTheDocument()
    expect(formulario.getByRole('option', { name: 'Bia Diretora' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('só com as categorias em falta, não fala da chave Pix', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?natureza=ENTRADA': FALHOU,
      'GET /financeiro/chaves-pix/': [],
      'GET /financeiro/pessoas/?finalidade=devedor': [],
      'GET /financeiro/cobrancas/?limite=20': VAZIA,
    })
    abrir('/cobrancas')

    const aviso = await screen.findByRole('alert')
    expect(aviso).toHaveTextContent('Não foi possível carregar: categorias.')
    expect(aviso).not.toHaveTextContent('chave')
  })
})

describe('e-mails de acesso', () => {
  const SEM_SESSAO = { 'GET /acesso/sessao/': { usuario: null }, ...SEM_GOOGLE }
  const NAO_ENVIOU = 'Não foi possível enviar o pedido. Tente de novo.'
  const REENVIO = 'POST /acesso/verificacoes/reenviar/'
  const falhas: [string, unknown][] = [
    ['sem rede', semRede],
    ['com erro da API', FALHOU],
  ]
  const neutras: [string, unknown][] = [
    ['conta que não existe', erro(404, 'NOT_FOUND', 'Conta não encontrada.')],
    ['muitas tentativas', erro(429, 'MUITAS_TENTATIVAS')],
  ]

  async function pedirSenha(resposta: unknown) {
    simularApi({ ...SEM_SESSAO, 'POST /acesso/senhas/recuperar/': resposta })
    const user = userEvent.setup()
    abrir('/recuperar-senha')
    await user.type(await screen.findByLabelText('E-mail'), 'caio@exemplo.com')
    await user.click(screen.getByRole('button', { name: 'Enviar instruções' }))
    return user
  }

  async function pedirReenvio(resposta: unknown) {
    simularApi({ ...SEM_SESSAO, 'POST /acesso/sessao/': erro(403, 'EMAIL_NAO_VERIFICADO'), [REENVIO]: resposta })
    const user = userEvent.setup()
    abrir('/entrar')
    await user.type(await screen.findByLabelText('Nome de usuário ou e-mail'), 'caio')
    await user.type(screen.getByLabelText('Senha'), 'uma-senha-comprida')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    await user.click(await screen.findByRole('button', { name: 'Reenviar o link de verificação' }))
    return user
  }

  it.each(falhas)('recuperar a senha %s: não diz que enviou e deixa tentar de novo', async (_nome, falha) => {
    const user = await pedirSenha(depoisDeFalhar([204, null], falha))

    expect(await screen.findByRole('alert')).toHaveTextContent(NAO_ENVIOU)
    expect(screen.queryByText(/enviamos as instruções/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toHaveValue('caio@exemplo.com')
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText(/Se houver uma conta com esse e-mail/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each(neutras)('recuperar a senha com %s: a resposta é a de sempre', async (_nome, resposta) => {
    await pedirSenha(resposta)

    expect(await screen.findByText(/Se houver uma conta com esse e-mail/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each(falhas)('reenviar o link %s: não diz que enviou e deixa tentar de novo', async (_nome, falha) => {
    const user = await pedirReenvio(depoisDeFalhar([204, null], falha))

    expect(await screen.findByText(NAO_ENVIOU)).toHaveAttribute('role', 'alert')
    expect(screen.queryByText(/enviamos outro link/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText(/enviamos outro link/)).toBeInTheDocument()
    expect(screen.queryByText(NAO_ENVIOU)).not.toBeInTheDocument()
  })

  it.each(neutras)('reenviar o link com %s: a resposta é a de sempre', async (_nome, resposta) => {
    await pedirReenvio(resposta)

    expect(await screen.findByText(/enviamos outro link/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
