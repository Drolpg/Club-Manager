import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { confirmarNoDialogo } from './test/confirmar'
import { erro, simularApi } from './test/api'
import {
  AGORA,
  BIA,
  COMO_ADMIN,
  MENSALIDADE,
  REFERENCIAS_DE_GASTOS,
  VAZIA,
  detalheDaSaida,
} from './test/dados'

afterEach(() => vi.unstubAllGlobals())

describe('comentar com páginas por carregar (RF-135)', () => {
  const ROTA = '/comunicacao/comunicados/k1/comentarios/'
  const comentario = (id: string) => ({
    id,
    autor: BIA,
    texto: `Comentário ${id}`,
    situacao: 'VISIVEL',
    criado_em: AGORA,
    editado: false,
    editado_em: null,
    oculto: null,
    acoes: [],
  })
  const textos = () => screen.getAllByText(/^Comentário c\d$/).map((item) => item.textContent)

  it('a página seguinte continua de onde a lista parou, e não do comentário novo', async () => {
    simularApi({
      ...COMO_ADMIN,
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
        total_de_comentarios: 4,
        acoes: ['comentar'],
      },
      [`GET ${ROTA}`]: { itens: [comentario('c1')], tem_mais: true },
      [`POST ${ROTA}`]: [201, comentario('c5')],
      [`GET ${ROTA}?depois=c1`]: { itens: [comentario('c2'), comentario('c3')], tem_mais: true },
      [`GET ${ROTA}?depois=c3`]: { itens: [comentario('c4'), comentario('c5')], tem_mais: false },
    })
    const user = userEvent.setup()
    abrir('/feed/k1')
    await screen.findByText('Comentário c1')
    await user.type(screen.getByLabelText('Seu comentário'), 'oi')
    await user.click(screen.getByRole('button', { name: 'Comentar' }))
    await screen.findByText('Comentário c5')

    await user.click(screen.getByRole('button', { name: 'Carregar mais comentários' }))
    await screen.findByText('Comentário c3')
    expect(textos()).toEqual(['Comentário c1', 'Comentário c2', 'Comentário c3', 'Comentário c5'])

    await user.click(screen.getByRole('button', { name: 'Carregar mais comentários' }))
    await screen.findByText('Comentário c4')
    expect(textos()).toEqual([1, 2, 3, 4, 5].map((n) => `Comentário c${n}`))
  })
})

describe('devolução à espera de validação (RF-078)', () => {
  async function abrirSaida(total_devolvido_pendente: string) {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/saidas/s-1/': detalheDaSaida('s-1', { total_devolvido_pendente }),
      'GET /financeiro/saidas/s-1/historico/': [],
    })
    abrir('/saidas/s-1')
    await screen.findByText('Devoluções validadas')
  }

  it('a saída mostra quanto falta validar', async () => {
    await abrirSaida('50.00')
    expect(screen.getByText('Devoluções a validar').nextElementSibling).toHaveTextContent(/R\$\s50,00/)
  })

  it('sem nada a validar, a linha não aparece', async () => {
    await abrirSaida('0.00')
    expect(screen.queryByText('Devoluções a validar')).not.toBeInTheDocument()
  })
})

describe('reenviar um complemento (RF-079)', () => {
  it('a categoria e o setor são os da saída de origem e não podem ser trocados', async () => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
      'GET /aprovacoes/solicitacoes/s-7/': {
        id: 's-7',
        tipo: 'financeiro.gasto',
        tipo_nome: 'Solicitação de gasto',
        tem_valor: true,
        situacao: 'CONTESTADA',
        solicitante: BIA,
        aprovador_indicado: null,
        numero_da_versao_atual: 1,
        criada_em: AGORA,
        atualizada_em: AGORA,
        versoes: [
          {
            numero: 1,
            conteudo: {
              descricao: 'Complemento: frete',
              categoria_id: 'cat-antiga',
              categoria_nome: 'Transporte',
              setor_id: 'set-antigo',
              setor_nome: 'Logística',
              itens: [{ descricao: 'Diferença', valor: '80.00' }],
              cotacao_id: null,
              cotacao_nome: '',
              saida_origem_id: 'sai-9',
            },
            valor: '80.00',
            resumo: 'Complemento: frete',
            autor: BIA,
            justificativa: '',
            criada_em: AGORA,
            decisao: null,
          },
        ],
        acoes: ['reenviar'],
      },
      'GET /aprovacoes/solicitacoes/s-7/historico/': [],
      'POST /aprovacoes/solicitacoes/s-7/reenviar/': {},
    })
    abrir('/solicitacoes/s-7')
    await userEvent.click(await screen.findByRole('button', { name: 'Reenviar' }))
    const formulario = within(screen.getByRole('form', { name: 'Reenviar' }))
    expect(formulario.queryByLabelText('Categoria de saída')).not.toBeInTheDocument()
    expect(formulario.queryByLabelText('Setor')).not.toBeInTheDocument()
    expect(
      formulario.getByText('Transporte, do setor Logística, como na saída de origem.'),
    ).toBeInTheDocument()
    await userEvent.click(formulario.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() =>
      expect(chamadas.find((c) => c.caminho.endsWith('/reenviar/'))?.corpo).toMatchObject({
        conteudo: { categoria_id: 'cat-antiga', setor_id: 'set-antigo', saida_origem_id: 'sai-9' },
      }),
    )
  })
})

describe('quem registrou a entrada (RN-012)', () => {
  it('lê que não pode validá-la nem rejeitá-la', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/entradas/resumo/': { quantidade: 0, total: '0.00' },
      'GET /financeiro/entradas/?limite=20': erro(403, 'REGISTRADOR_NAO_VALIDA'),
    })
    abrir('/entradas')
    expect(
      await screen.findByText('Quem registrou a entrada não pode validá-la nem rejeitá-la.'),
    ).toBeInTheDocument()
  })
})

describe('cobrança em lote (RF-049)', () => {
  it('busca a pessoa pelo nome, sem acento, e guarda quem já foi escolhido', async () => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
      'GET /financeiro/chaves-pix/': [],
      'GET /financeiro/pessoas/?finalidade=devedor': [
        { id: 'p-1', nome: 'Caio Diretor' },
        { id: 'p-2', nome: 'Édu Araújo' },
      ],
      'GET /financeiro/cobrancas/?limite=20': VAZIA,
      'POST /financeiro/cobrancas/lote/': [201, []],
    })
    const user = userEvent.setup()
    abrir('/cobrancas')
    const lote = within(await screen.findByRole('form', { name: 'Cobrança em lote' }))
    await user.click(await lote.findByRole('checkbox', { name: 'Caio Diretor' }))

    const busca = lote.getByLabelText('Buscar pessoa')
    await user.type(busca, 'edu ara{Enter}')
    expect(lote.queryByRole('checkbox', { name: 'Caio Diretor' })).not.toBeInTheDocument()
    expect(lote.getByText('1 pessoa escolhida.')).toBeInTheDocument()
    // O Enter na busca não envia o lote.
    expect(chamadas.some((c) => c.metodo === 'POST')).toBe(false)
    await user.click(lote.getByRole('checkbox', { name: 'Édu Araújo' }))
    expect(lote.getByText('2 pessoas escolhidas.')).toBeInTheDocument()

    await user.clear(busca)
    await user.type(busca, 'zz')
    expect(lote.getByText('Nenhuma pessoa com esse nome.')).toBeInTheDocument()
    await user.clear(busca)
    expect(lote.getByRole('checkbox', { name: 'Caio Diretor' })).toBeChecked()

    await user.click(lote.getByRole('button', { name: 'Criar em lote' }))
    await confirmarNoDialogo(user, 'Criar em lote')
    await waitFor(() =>
      expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toMatchObject({ devedor_ids: ['p-1', 'p-2'] }),
    )
  })
})
