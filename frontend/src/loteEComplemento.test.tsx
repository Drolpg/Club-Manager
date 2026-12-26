import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { confirmarNoDialogo } from './test/confirmar'
import { erro, simularApi } from './test/api'
import { AGORA, BIA, COMO_ADMIN, MENSALIDADE, REFERENCIAS_DE_GASTOS, VAZIA } from './test/dados'

afterEach(() => vi.unstubAllGlobals())

describe('dois comentários enviados com páginas por carregar (RF-135)', () => {
  const ROTA = '/comunicacao/comunicados/k1/comentarios/'
  const comentario = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    autor: { id: 'u-0', nome: 'Ana Admin' },
    texto: `Comentário ${id}`,
    situacao: 'VISIVEL',
    criado_em: AGORA,
    editado: false,
    editado_em: null,
    oculto: null,
    acoes: ['ocultar_comentario'],
    ...extra,
  })
  const textos = () => screen.getAllByText(/^Comentário c\d$/).map((item) => item.textContent)

  it.each([
    ['a API ainda o manda', true],
    ['a API já não o manda', false],
  ])('com um deles oculto, nada é pulado nem repetido (%s)', async (_caso, vem) => {
    const oculto = comentario('c5', { situacao: 'OCULTO', acoes: [] })
    let enviados = 0
    const chamadas = simularApi({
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
      [`POST ${ROTA}`]: () => [201, comentario(++enviados === 1 ? 'c5' : 'c6')],
      'POST /comunicacao/comentarios/c5/ocultar/': oculto,
      [`GET ${ROTA}?depois=c1`]: { itens: [comentario('c2'), comentario('c3')], tem_mais: true },
      [`GET ${ROTA}?depois=c3`]: {
        itens: [comentario('c4'), ...(vem ? [oculto] : []), comentario('c6')],
        tem_mais: false,
      },
    })
    const user = userEvent.setup()
    abrir('/feed/k1')
    await screen.findByText('Comentário c1')
    for (const id of ['c5', 'c6']) {
      await user.type(screen.getByLabelText('Seu comentário'), 'oi')
      await user.click(screen.getByRole('button', { name: 'Comentar' }))
      await screen.findByText(`Comentário ${id}`)
    }
    const quinto = screen.getByText('Comentário c5').closest('li') as HTMLElement
    await user.click(within(quinto).getByRole('button', { name: 'Ocultar' }))
    await within(quinto).findByText('Oculto')

    await user.click(screen.getByRole('button', { name: 'Carregar mais comentários' }))
    await screen.findByText('Comentário c3')
    expect(textos()).toEqual([1, 2, 3, 5, 6].map((n) => `Comentário c${n}`))
    await user.click(screen.getByRole('button', { name: 'Carregar mais comentários' }))
    await screen.findByText('Comentário c4')

    expect([...textos()].sort()).toEqual([1, 2, 3, 4, 5, 6].map((n) => `Comentário c${n}`))
    expect(chamadas.filter((c) => c.caminho.includes('depois=')).map((c) => c.caminho)).toEqual([
      `${ROTA}?depois=c1`,
      `${ROTA}?depois=c3`,
    ])
  })
})

describe('quem recebe a cobrança em lote (RF-049)', () => {
  const LOTE = '/financeiro/cobrancas/lote/'

  async function abrirLote() {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
      'GET /financeiro/chaves-pix/': [],
      'GET /financeiro/pessoas/?finalidade=devedor': [
        { id: 'p-1', nome: 'Caio Diretor' },
        { id: 'p-2', nome: 'Édu Araújo' },
        { id: 'p-3', nome: 'Dora Araújo' },
      ],
      'GET /financeiro/cobrancas/?limite=20': VAZIA,
      [`POST ${LOTE}`]: [201, []],
    })
    abrir('/cobrancas')
    const lote = within(await screen.findByRole('form', { name: 'Cobrança em lote' }))
    await lote.findByRole('checkbox', { name: 'Caio Diretor' })
    return { lote, envio: () => chamadas.find((c) => c.caminho === LOTE)?.corpo as Record<string, unknown> }
  }

  it('só os marcados, também com a busca escondendo um deles', async () => {
    const { lote, envio } = await abrirLote()
    const user = userEvent.setup()
    await user.click(lote.getByRole('checkbox', { name: 'Caio Diretor' }))
    await user.type(lote.getByLabelText('Buscar pessoa'), 'ARAUJO')
    await user.click(lote.getByRole('checkbox', { name: 'Édu Araújo' }))
    await user.click(lote.getByRole('checkbox', { name: 'Dora Araújo' }))
    await user.click(lote.getByRole('checkbox', { name: 'Dora Araújo' }))
    expect(lote.queryByRole('checkbox', { name: 'Caio Diretor' })).not.toBeInTheDocument()
    expect(lote.getByText('2 pessoas escolhidas.')).toBeInTheDocument()
    await user.click(lote.getByRole('button', { name: 'Criar em lote' }))
    await confirmarNoDialogo(user, 'Criar em lote')
    await waitFor(() => expect(envio()).toBeDefined())
    expect(envio().devedor_ids).toEqual(['p-1', 'p-2'])
    expect(envio().todos_ativos_com_cargo).toBe(false)
  })

  it('buscar não marca ninguém, e o teclado marca só quem está em foco', async () => {
    const { lote, envio } = await abrirLote()
    const user = userEvent.setup()
    await user.type(lote.getByLabelText('Buscar pessoa'), 'dora')
    expect(lote.getByRole('button', { name: 'Criar em lote' })).toBeDisabled()
    await user.tab()
    expect(lote.getByRole('checkbox', { name: 'Dora Araújo' })).toHaveFocus()
    await user.keyboard(' ')
    await user.click(lote.getByRole('button', { name: 'Criar em lote' }))
    await confirmarNoDialogo(user, 'Criar em lote')
    await waitFor(() => expect(envio()).toBeDefined())
    expect(envio().devedor_ids).toEqual(['p-3'])
    expect(envio().todos_ativos_com_cargo).toBe(false)
  })
})

describe('complemento reenviado ou editado (RF-079)', () => {
  it.each([
    ['Reenviar', 'reenviar'],
    ['Editar', 'editar'],
  ])('%s mantém categoria e setor, e a recusa deles aparece', async (rotulo, acao) => {
    const ENVIO = `/aprovacoes/solicitacoes/s-7/${acao}/`
    const recusa = 'Escolha uma categoria de saída ativa.'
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
        acoes: [acao],
      },
      'GET /aprovacoes/solicitacoes/s-7/historico/': [],
      [`POST ${ENVIO}`]: erro(400, 'VALIDATION_ERROR', 'Confira os campos.', { categoria_id: [recusa] }),
    })
    abrir('/solicitacoes/s-7')
    await userEvent.click(await screen.findByRole('button', { name: rotulo }))
    const formulario = within(screen.getByRole('form', { name: rotulo }))
    expect(formulario.queryByLabelText('Categoria de saída')).not.toBeInTheDocument()
    expect(formulario.queryByLabelText('Setor')).not.toBeInTheDocument()
    await userEvent.click(formulario.getByRole('button', { name: 'Confirmar' }))
    expect(await formulario.findByText(recusa)).toBeInTheDocument()
    expect(chamadas.find((c) => c.caminho === ENVIO)?.corpo).toMatchObject({
      conteudo: { categoria_id: 'cat-antiga', setor_id: 'set-antigo', saida_origem_id: 'sai-9' },
    })
  })
})
