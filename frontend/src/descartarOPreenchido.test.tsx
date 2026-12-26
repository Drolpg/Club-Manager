import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import { AGORA, BIA, COMO_ADMIN, detalheDaCobranca, detalheDaSaida } from './test/dados'

// Fechar ou trocar de ação não apaga, sem perguntar, o que a pessoa preencheu. É a regra do aplicativo.

const ENTRADA = {
  id: 'ent-1',
  tipo: 'SEM_DEVEDOR',
  categoria_id: 'cat-1',
  categoria_nome: 'Diversos',
  saida_id: null,
  valor: '40.00',
  data: '2026-11-05',
  origem: 'Rifa',
  evidencia_texto: '',
  comprovante_disponivel: false,
  comprovante_nome: '',
  registrada_por: BIA,
  situacao: 'EM_VALIDACAO',
  decidido_por: null,
  motivo_texto: '',
  decisao_texto: '',
  registrada_em: AGORA,
  decidido_em: null,
  estorno: null,
  acoes: ['validar', 'rejeitar'],
}

const CASOS = [
  {
    nome: 'cobrança',
    caminho: '/cobrancas/c-1',
    rotas: {
      'GET /financeiro/cobrancas/c-1/': detalheDaCobranca('c-1', { acoes: ['questionar', 'isentar'] }),
      'GET /financeiro/cobrancas/c-1/historico/': [],
    },
    primeira: 'Questionar',
    formulario: 'Questionar',
    segunda: 'Isentar',
    outro: 'Isentar',
    campo: 'Justificativa',
  },
  {
    nome: 'saída',
    caminho: '/saidas/s-1',
    rotas: {
      'GET /financeiro/saidas/s-1/': detalheDaSaida('s-1', { acoes: ['prestar_contas', 'liquidar'] }),
      'GET /financeiro/saidas/s-1/historico/': [],
    },
    primeira: 'Prestar contas',
    formulario: 'Prestar contas',
    segunda: 'Liquidar',
    outro: 'Liquidar',
    campo: 'Descrição / justificativa',
  },
  {
    nome: 'solicitação',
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
        versoes: [],
        acoes: ['reabrir', 'retirar'],
      },
      'GET /aprovacoes/solicitacoes/s-1/historico/': [],
    },
    primeira: 'Reabrir',
    formulario: 'Reabrir',
    segunda: 'Retirar',
    outro: 'Retirar',
    campo: 'Justificativa',
  },
  {
    nome: 'entrada',
    caminho: '/entradas',
    rotas: {
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/entradas/resumo/': { quantidade: 0, total: '0.00' },
      'GET /financeiro/entradas/?limite=20': { itens: [ENTRADA], tem_mais: false },
      'GET /aprovacoes/motivos/?tipo_de_decisao=financeiro.entrada_validar': [],
      'GET /aprovacoes/motivos/?tipo_de_decisao=financeiro.entrada_rejeitar': [],
    },
    primeira: 'Validar',
    formulario: 'Validar entrada',
    segunda: 'Rejeitar',
    outro: 'Rejeitar entrada',
    campo: 'Texto (opcional)',
  },
]

const form = (nome: string) => within(screen.getByRole('form', { name: nome }))
const botao = (nome: string) => screen.getByRole('button', { name: nome })

async function abrirAcao(caso: (typeof CASOS)[number]) {
  simularApi({ ...COMO_ADMIN, ...caso.rotas })
  abrir(caso.caminho)
  await userEvent.click(await screen.findByRole('button', { name: caso.primeira }))
}

afterEach(() => vi.unstubAllGlobals())

describe('formulário preenchido', () => {
  it.each(CASOS)('$nome: trocar de ação pergunta antes, e "Cancelar" guarda o texto', async (caso) => {
    await abrirAcao(caso)
    await userEvent.type(form(caso.formulario).getByLabelText(caso.campo), 'Meu texto')
    await userEvent.click(botao(caso.segunda))

    const dialogo = within(await screen.findByRole('dialog', { name: 'Descartar' }))
    await userEvent.click(dialogo.getByRole('button', { name: 'Cancelar' }))
    expect(form(caso.formulario).getByLabelText(caso.campo)).toHaveValue('Meu texto')

    await userEvent.click(botao(caso.segunda))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Descartar' }))
    expect(await screen.findByRole('form', { name: caso.outro })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it.each(CASOS)('$nome: "Fechar" também pergunta', async (caso) => {
    await abrirAcao(caso)
    await userEvent.type(form(caso.formulario).getByLabelText(caso.campo), 'Meu texto')
    await userEvent.click(form(caso.formulario).getByRole('button', { name: 'Fechar' }))
    const dialogo = within(await screen.findByRole('dialog'))
    await userEvent.click(dialogo.getByRole('button', { name: 'Descartar' }))
    await waitFor(() => expect(screen.queryByRole('form', { name: caso.formulario })).not.toBeInTheDocument())
  })

  it.each(CASOS)('$nome: intacto, troca sem perguntar', async (caso) => {
    await abrirAcao(caso)
    await userEvent.click(botao(caso.segunda))
    expect(await screen.findByRole('form', { name: caso.outro })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('o envio recusado continua com o que perder', async () => {
    const [caso] = CASOS
    simularApi({
      ...COMO_ADMIN,
      ...caso.rotas,
      'POST /financeiro/cobrancas/c-1/questionar/': erro(403, 'PERMISSION_DENIED'),
    })
    abrir(caso.caminho)
    await userEvent.click(await screen.findByRole('button', { name: caso.primeira }))
    await userEvent.type(form(caso.formulario).getByLabelText(caso.campo), 'Meu texto')
    await userEvent.click(form(caso.formulario).getByRole('button', { name: 'Confirmar' }))
    await form(caso.formulario).findByRole('alert')
    await userEvent.click(form(caso.formulario).getByRole('button', { name: 'Fechar' }))
    expect(await screen.findByRole('dialog', { name: 'Descartar' })).toBeInTheDocument()
  })
})
