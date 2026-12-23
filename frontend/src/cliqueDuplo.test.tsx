import { act, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import {
  AGORA,
  BIA,
  COMO_ADMIN,
  REFERENCIAS_DE_GASTOS,
  detalheDaCobranca,
  detalheDaSaida,
} from './test/dados'
import { escolherPessoa } from './test/escolherPessoa'
import { segurar } from './test/segurar'

// Desabilitar o botão só vale no próximo desenho da tela: o segundo clique pode chegar antes. A chave do envio não
// dispensa a trava: o pedido repetido ainda sairia, e nem toda rota tem chave.

type Rotas = Parameters<typeof simularApi>[0]

async function preencherGasto(user: UserEvent) {
  await user.type(await screen.findByLabelText('Descrição geral'), 'Viagem')
  await screen.findByRole('option', { name: 'Transporte' })
  await user.selectOptions(screen.getByLabelText('Categoria de saída'), 'cat-s1')
  await user.selectOptions(screen.getByLabelText('Setor'), 'set-1')
  await user.type(screen.getByLabelText('Descrição do item 1'), 'Ônibus')
  await user.type(screen.getByLabelText('Valor do item 1 (R$)'), '250,00')
}

const DO_GASTO: Rotas = {
  'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
  'GET /aprovacoes/solicitacoes/sol-1/': erro(404, 'NOT_FOUND'),
}

const abrirAcao = (nome: string) => async (user: UserEvent) => {
  await user.click(await screen.findByRole('button', { name: nome }))
}

afterEach(() => vi.unstubAllGlobals())

describe('dois cliques no mesmo instante mandam um pedido só', () => {
  const CASOS: {
    nome: string
    caminho: string
    rotas: Rotas
    botao: string
    envio: string
    antes?: (user: UserEvent) => Promise<void>
  }[] = [
    {
      nome: 'pedido de gasto',
      caminho: '/gastos/novo',
      rotas: DO_GASTO,
      botao: 'Enviar solicitação',
      envio: '/financeiro/gastos/',
      antes: preencherGasto,
    },
    {
      nome: 'documento',
      caminho: '/documentos',
      rotas: {
        'GET /comunicacao/documentos/': { itens: [], tem_mais: false },
        'GET /comunicacao/categorias/': [],
      },
      botao: 'Enviar documento',
      envio: '/comunicacao/documentos/',
    },
    {
      nome: 'ata',
      caminho: '/documentos',
      rotas: {
        'GET /comunicacao/documentos/': { itens: [], tem_mais: false },
        'GET /comunicacao/categorias/': [],
      },
      botao: 'Registrar ata',
      envio: '/comunicacao/documentos/atas/',
    },
    {
      nome: 'comunicado',
      caminho: '/feed/novo',
      rotas: { 'GET /comunicacao/documentos/': { itens: [], tem_mais: false } },
      botao: 'Publicar',
      envio: '/comunicacao/comunicados/',
    },
    {
      nome: 'evento',
      caminho: '/eventos/novo',
      rotas: {
        'GET /eventos/referencias/': {
          categorias: [],
          aprovadores: [],
          precisa_indicar_aprovador: false,
        },
      },
      botao: 'Propor evento',
      envio: '/eventos/',
    },
    {
      nome: 'complemento da saída',
      caminho: '/saidas/s-1',
      rotas: {
        ...DO_GASTO,
        'GET /financeiro/saidas/s-1/': detalheDaSaida('s-1', {
          situacao: 'EM_CONFERENCIA',
          acoes: ['pedir_complemento'],
        }),
        'GET /financeiro/saidas/s-1/historico/': [],
      },
      botao: 'Confirmar',
      envio: '/financeiro/saidas/s-1/complementos/',
      antes: abrirAcao('Pedir complemento'),
    },
    {
      nome: 'edição do comentário',
      caminho: '/feed/k1',
      rotas: {
        'GET /comunicacao/comunicados/k1/': {
          id: 'k1',
          tipo: 'COMUNICADO',
          titulo: 'Aviso',
          texto: 'Texto do aviso',
          autor: BIA,
          situacao: 'PUBLICADO',
          fixado: false,
          fixado_em: null,
          publicado_em: AGORA,
          editado: false,
          editado_em: null,
          despublicado: null,
          documentos: [],
          reacoes: { contagem: { CIENTE: 0, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 }, minha: null },
          total_de_comentarios: 1,
          acoes: [],
        },
        'GET /comunicacao/comunicados/k1/comentarios/': {
          itens: [
            {
              id: 'co-1',
              autor: BIA,
              texto: 'Combinado',
              situacao: 'VISIVEL',
              criado_em: AGORA,
              editado: false,
              oculto: null,
              acoes: ['editar_comentario'],
            },
          ],
          tem_mais: false,
        },
      },
      botao: 'Salvar',
      envio: '/comunicacao/comentarios/co-1/editar/',
      antes: abrirAcao('Editar'),
    },
    {
      nome: 'liquidação da saída',
      caminho: '/saidas/s-1',
      rotas: {
        'GET /financeiro/saidas/s-1/': detalheDaSaida('s-1', {
          situacao: 'EM_CONFERENCIA',
          acoes: ['liquidar'],
        }),
        'GET /financeiro/saidas/s-1/historico/': [],
      },
      botao: 'Confirmar',
      envio: '/financeiro/saidas/s-1/liquidar/',
      antes: abrirAcao('Liquidar'),
    },
    {
      nome: 'pagamento da cobrança',
      caminho: '/cobrancas/c-1',
      rotas: {
        'GET /financeiro/cobrancas/c-1/': detalheDaCobranca('c-1', { acoes: ['registrar_pagamento'] }),
        'GET /financeiro/cobrancas/c-1/historico/': [],
        'GET /financeiro/pessoas/?finalidade=recebedor': [BIA],
      },
      botao: 'Confirmar',
      envio: '/financeiro/cobrancas/c-1/pagamentos/',
      antes: async (user) => {
        await abrirAcao('Registrar pagamento')(user)
        await user.selectOptions(screen.getByLabelText('Forma'), 'EM_MAO')
        await escolherPessoa(screen.getByRole('form', { name: 'Registrar pagamento' }), 'Recebedor', BIA.nome)
      },
    },
    {
      nome: 'aprovação da solicitação',
      caminho: '/solicitacoes/s-1',
      rotas: {
        'GET /aprovacoes/solicitacoes/s-1/': {
          id: 's-1',
          tipo: 'teste.pedido',
          tipo_nome: 'Pedido de teste',
          tem_valor: false,
          situacao: 'EM_ANALISE',
          solicitante: BIA,
          aprovador_indicado: null,
          numero_da_versao_atual: 1,
          criada_em: AGORA,
          atualizada_em: AGORA,
          versoes: [
            {
              numero: 1,
              conteudo: {},
              valor: null,
              resumo: 'Pedido',
              autor: BIA,
              justificativa: '',
              criada_em: AGORA,
              decisao: null,
            },
          ],
          acoes: ['aprovar'],
        },
        'GET /aprovacoes/solicitacoes/s-1/historico/': [],
        'GET /aprovacoes/motivos/?tipo_de_decisao=solicitacao.aprovar': [],
      },
      botao: 'Confirmar',
      envio: '/aprovacoes/solicitacoes/s-1/aprovar/',
      antes: abrirAcao('Aprovar'),
    },
  ]

  it.each(CASOS)('$nome', async ({ caminho, rotas, botao, envio, antes }) => {
    const chamadas = simularApi({ ...COMO_ADMIN, ...rotas, [`POST ${envio}`]: erro(422, 'VALOR_INVALIDO') })
    const { soltar } = segurar(`POST ${envio}`)
    const user = userEvent.setup()
    abrir(caminho)
    await antes?.(user)
    const alvo = await screen.findByRole('button', { name: botao })
    await waitFor(() => expect(alvo).toBeEnabled())

    await act(async () => {
      alvo.click()
      alvo.click()
    })

    expect(chamadas.filter((c) => c.metodo === 'POST' && c.caminho === envio)).toHaveLength(1)
    // A trava solta com a resposta, também quando ela é uma recusa.
    await act(async () => soltar())
    await waitFor(() => expect(alvo).toBeEnabled())
  })
})
