import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import { AGORA, BIA, COMO_ADMIN, REFERENCIAS_DE_GASTOS } from './test/dados'

// RF-035 a RF-038, RF-079: o formulário da solicitação lê o valor como os outros e mostra a lista que falhou.

const DETALHE = '/aprovacoes/solicitacoes/s-1/'
const REFERENCIAS = 'GET /financeiro/referencias-gastos/'
const MOTIVO = 'Um número válido é necessário.'
const NA_TELA = 'Informe um valor em reais, como 150,00.'

const ACOES = {
  Reenviar: { acao: 'reenviar', situacao: 'CONTESTADA' },
  Editar: { acao: 'editar', situacao: 'EM_ANALISE' },
} as const

function solicitacao(acoes: string[], situacao = 'EM_ANALISE') {
  return {
    id: 's-1',
    tipo: 'financeiro.gasto',
    tipo_nome: 'Solicitação de gasto',
    tem_valor: true,
    situacao,
    solicitante: BIA,
    aprovador_indicado: null,
    numero_da_versao_atual: 1,
    criada_em: AGORA,
    atualizada_em: AGORA,
    versoes: [
      {
        numero: 1,
        conteudo: {
          descricao: 'Viagem',
          categoria_id: 'cat-s1',
          categoria_nome: 'Transporte',
          setor_id: 'set-1',
          setor_nome: 'Logística',
          itens: [{ descricao: 'Van', valor: '100.00' }],
          cotacao_id: null,
          cotacao_nome: '',
          saida_origem_id: null,
          evento_id: null,
        },
        valor: '100.00',
        resumo: 'Viagem',
        autor: BIA,
        justificativa: '',
        criada_em: AGORA,
        decisao: null,
      },
    ],
    acoes,
  }
}

async function abrirFormulario(rotulo: string, detalhe: unknown, rotas: Record<string, unknown> = {}) {
  const chamadas = simularApi({
    ...COMO_ADMIN,
    [`GET ${DETALHE}`]: detalhe,
    [`GET ${DETALHE}historico/`]: [],
    'GET /financeiro/caixa/': {
      total_entradas_validadas: '0.00',
      total_saidas_liquidadas: '0.00',
      total_comprometido: '0.00',
    },
    [REFERENCIAS]: REFERENCIAS_DE_GASTOS,
    ...rotas,
  })
  const user = userEvent.setup()
  abrir('/solicitacoes/s-1')
  await user.click(await screen.findByRole('button', { name: rotulo }))
  return { chamadas, user, formulario: within(screen.getByRole('form', { name: rotulo })) }
}

/** Falha na primeira vez e responde depois. */
function depoisDeFalhar(resposta: unknown) {
  let vezes = 0
  return () => (vezes++ === 0 ? erro(500, 'INTERNAL_ERROR') : resposta)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('valor digitado na solicitação', () => {
  it.each(Object.keys(ACOES) as (keyof typeof ACOES)[])(
    '%s: o item vai na forma da API e mostra a própria recusa',
    async (rotulo) => {
      const { acao, situacao } = ACOES[rotulo]
      const recusa = erro(400, 'VALIDATION_ERROR', 'x', {
        itens: { 0: { valor: [MOTIVO] } },
      })
      const { chamadas, user, formulario } = await abrirFormulario(rotulo, solicitacao([acao], situacao), {
        [`POST ${DETALHE}${acao}/`]: recusa,
      })
      const campo = formulario.getByLabelText('Valor do item 1 (R$)')
      await user.clear(campo)
      await user.type(campo, '1.500,00')
      expect(formulario.getByText('Total calculado: R$ 1.500,00')).toBeInTheDocument()

      await user.click(formulario.getByRole('button', { name: 'Confirmar' }))

      expect(await formulario.findByText(NA_TELA)).toHaveClass('erro-de-campo')
      expect(campo).toHaveAttribute('aria-invalid', 'true')
      const corpo = chamadas.find((c) => c.metodo === 'POST')?.corpo as Record<string, unknown>
      expect(corpo.conteudo).toMatchObject({ itens: [{ descricao: 'Van', valor: '1500.00' }] })
    },
  )

  it.each([
    ['1.500,00', '1500.00'],
    ['15.00,5', '15.00,5'],
    ['  ', null],
  ])('o teto "%s" vai como "%s"', async (digitado, enviado) => {
    const { chamadas, user, formulario } = await abrirFormulario('Contestar', solicitacao(['contestar']), {
      'GET /aprovacoes/motivos/?tipo_de_decisao=solicitacao.contestar': [],
      [`POST ${DETALHE}contestar/`]: solicitacao([], 'CONTESTADA'),
    })
    await user.type(formulario.getByLabelText('Teto sugerido (opcional)'), digitado)

    await user.click(formulario.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'POST')).toBe(true))
    const corpo = chamadas.find((c) => c.metodo === 'POST')?.corpo
    expect(corpo).toMatchObject({ versao: 1, teto_sugerido: enviado })
  })
})

describe('listas da solicitação que não carregam', () => {
  it.each([
    ['Aprovar', 'aprovar'],
    ['Contestar', 'contestar'],
    ['Recusar', 'recusar'],
  ])('%s: a falha dos motivos aparece, e a nova tentativa os traz', async (rotulo, acao) => {
    const tipo = `solicitacao.${acao}`
    const { user, formulario } = await abrirFormulario(rotulo, solicitacao([acao]), {
      [`GET /aprovacoes/motivos/?tipo_de_decisao=${tipo}`]: depoisDeFalhar([
        { id: 'm-1', tipo_de_decisao: tipo, texto: 'Conferido', ativo: true },
      ]),
    })

    const aviso = await formulario.findByText('Não foi possível carregar os motivos.', {}, { timeout: 2000 })
    expect(aviso).toHaveAttribute('role', 'alert')
    await user.click(formulario.getByRole('button', { name: 'Tentar de novo' }))

    expect(await formulario.findByRole('option', { name: 'Conferido' })).toBeInTheDocument()
    expect(formulario.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('Editar: a falha das referências aparece, e o que foi digitado continua', async () => {
    const { user, formulario } = await abrirFormulario('Editar', solicitacao(['editar']), {
      [REFERENCIAS]: depoisDeFalhar(REFERENCIAS_DE_GASTOS),
    })
    const aviso = await formulario.findByText(
      'Não foi possível carregar as categorias e os setores.',
      {},
      { timeout: 2000 },
    )
    expect(aviso).toHaveAttribute('role', 'alert')
    await user.type(formulario.getByLabelText('Descrição geral'), ' de ida')

    await user.click(formulario.getByRole('button', { name: 'Tentar de novo' }))

    expect(await formulario.findByRole('option', { name: 'Transporte' })).toBeInTheDocument()
    expect(formulario.getByLabelText('Categoria de saída')).toHaveValue('cat-s1')
    expect(formulario.getByLabelText('Descrição geral')).toHaveValue('Viagem de ida')
    expect(formulario.queryByRole('alert')).not.toBeInTheDocument()
  })
})
