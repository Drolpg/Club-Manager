import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { DIRETOR, erro, simularApi } from './test/api'
import { confirmarNoDialogo } from './test/confirmar'
import { AGORA, BIA, COMO_ADMIN, avisoPara, detalheDaCobranca } from './test/dados'
import { segurar } from './test/segurar'

// RF-031: abrir pelo sino outro item da mesma tela não leva junto o que se digitou no primeiro.

async function abrirAviso(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: 'Notificações' }))
  await user.click(await screen.findByRole('button', { name: /Aviso do sino/ }))
}

function solicitacao(id: string) {
  return {
    id,
    tipo: 'teste.pedido',
    tipo_nome: 'Pedido de teste',
    tem_valor: false,
    situacao: 'CONTESTADA',
    solicitante: BIA,
    aprovador_indicado: null,
    numero_da_versao_atual: 1,
    criada_em: AGORA,
    atualizada_em: AGORA,
    versoes: [
      {
        numero: 1,
        conteudo: { pedido: id },
        valor: null,
        resumo: `Pedido ${id}`,
        autor: BIA,
        justificativa: '',
        criada_em: AGORA,
        decisao: null,
      },
    ],
    acoes: ['reenviar'],
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('troca de item com o formulário aberto', () => {
  it('a solicitação seguinte não herda o formulário da anterior', async () => {
    simularApi({
      ...COMO_ADMIN,
      ...avisoPara('/solicitacoes/s-2'),
      'GET /aprovacoes/solicitacoes/s-1/': solicitacao('s-1'),
      'GET /aprovacoes/solicitacoes/s-1/historico/': [],
      'GET /aprovacoes/solicitacoes/s-2/': solicitacao('s-2'),
      'GET /aprovacoes/solicitacoes/s-2/historico/': [],
    })
    const user = userEvent.setup()
    abrir('/solicitacoes/s-1')
    await user.click(await screen.findByRole('button', { name: 'Reenviar' }))
    expect(screen.getByRole('form', { name: 'Reenviar' })).toBeInTheDocument()

    await abrirAviso(user)

    expect(await screen.findByRole('heading', { name: 'Pedido s-2' })).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Reenviar' })).not.toBeInTheDocument()
  })

  it('a cobrança seguinte não herda o comprovante da anterior', async () => {
    simularApi({
      ...COMO_ADMIN,
      ...avisoPara('/cobrancas/c-2'),
      'GET /financeiro/cobrancas/c-1/': detalheDaCobranca('c-1', { acoes: ['registrar_pagamento'] }),
      'GET /financeiro/cobrancas/c-1/historico/': [],
      'GET /financeiro/cobrancas/c-2/': detalheDaCobranca('c-2', { acoes: ['registrar_pagamento'] }),
      'GET /financeiro/cobrancas/c-2/historico/': [],
    })
    const user = userEvent.setup()
    abrir('/cobrancas/c-1')
    await user.click(await screen.findByRole('button', { name: 'Registrar pagamento' }))
    const recibo = new File(['x'], 'da-primeira.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText('Comprovante (PDF ou imagem)'), recibo)

    await abrirAviso(user)

    expect(await screen.findByRole('heading', { name: 'Mensalidade c-2' })).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Registrar pagamento' })).not.toBeInTheDocument()
  })
})

describe('classificação do usuário', () => {
  const CARGOS = [
    { id: 'ca-1', nome: 'Tesoureiro', ativo: true },
    { id: 'ca-2', nome: 'Secretário', ativo: true },
  ]
  const comCargo = (cargo: unknown) => ({ cargo, setores: [], permissoes: [] })
  const rotas = {
    ...COMO_ADMIN,
    ...avisoPara('/admin/usuarios/u-2'),
    'GET /permissoes/cargos/': CARGOS,
    'GET /permissoes/setores/': [],
    'GET /permissoes/concessoes/': [],
    'GET /acesso/usuarios/': [DIRETOR, { ...DIRETOR, id: 'u-2', nome: 'Caio Diretor' }],
    'GET /acesso/usuarios/u-1/historico/': [],
    'GET /acesso/usuarios/u-2/historico/': [],
    'GET /permissoes/usuarios/u-1/': comCargo(CARGOS[0]),
    'GET /permissoes/usuarios/u-2/': comCargo(CARGOS[1]),
  }

  it('a carga atrasada do primeiro não aparece na tela do segundo', async () => {
    simularApi(rotas)
    const { soltar } = segurar('GET /permissoes/usuarios/u-1/')
    const user = userEvent.setup()
    abrir('/admin/usuarios/u-1')
    await screen.findByRole('heading', { name: 'Usuário' })
    await abrirAviso(user)
    expect(await screen.findByRole('heading', { name: 'Caio Diretor' })).toBeInTheDocument()

    await act(async () => soltar())
    await act(async () => undefined)

    expect(screen.getByRole('heading', { name: 'Caio Diretor' })).toBeInTheDocument()
    expect(screen.getByLabelText('Cargo')).toHaveValue('ca-2')
  })

  it('se a carga do segundo falha, o primeiro não fica na tela para ser salvo no lugar dele', async () => {
    simularApi({ ...rotas, 'GET /permissoes/usuarios/u-2/': erro(500, 'INTERNAL_ERROR', 'falhou') })
    const user = userEvent.setup()
    abrir('/admin/usuarios/u-1')
    expect(await screen.findByRole('heading', { name: 'Bia Diretora' })).toBeInTheDocument()

    await abrirAviso(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('falhou')
    expect(screen.queryByRole('button', { name: 'Salvar classificação' })).not.toBeInTheDocument()
  })

  it('no mesmo usuário, a carga mais antiga que chega por último é descartada', async () => {
    let cargas = 0
    simularApi({
      ...rotas,
      // 1ª: a abertura; 2ª: depois do primeiro salvar, atrasada; 3ª: depois do segundo salvar.
      'GET /permissoes/usuarios/u-1/': () => comCargo(++cargas === 3 ? CARGOS[1] : CARGOS[0]),
      'PUT /permissoes/usuarios/u-1/classificacao/': comCargo(null),
    })
    const user = userEvent.setup()
    abrir('/admin/usuarios/u-1')
    const salvar = await screen.findByRole('button', { name: 'Salvar classificação' })
    const { soltar } = segurar('GET /permissoes/usuarios/u-1/', 1)
    await user.click(salvar)
    await confirmarNoDialogo(user, 'Salvar classificação')
    await waitFor(() => expect(cargas).toBe(2))
    await user.selectOptions(screen.getByLabelText('Cargo'), 'ca-2')
    await user.click(salvar)
    await confirmarNoDialogo(user, 'Salvar classificação')
    await waitFor(() => expect(cargas).toBe(3))
    const permissoes = () => within(screen.getByRole('main')).getByLabelText('Cargo')
    await waitFor(() => expect(permissoes()).toHaveValue('ca-2'))

    await act(async () => soltar())
    await act(async () => undefined)

    expect(permissoes()).toHaveValue('ca-2')
  })
})
