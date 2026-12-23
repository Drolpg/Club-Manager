import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { simularApi } from './test/api'
import { confirmarNoDialogo } from './test/confirmar'
import { AGORA, BIA, COMO_ADMIN, MENSALIDADE, recorrencia } from './test/dados'

// RF-047, RF-050, RF-136: o que se digitou e abandonou não volta na edição seguinte.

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

/** A linha da lista que tem o formulário de edição aberto. */
function edicao(botao: string) {
  return within(screen.getByRole('button', { name: botao }).closest('form') as HTMLElement)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('edição abandonada', () => {
  it('a chave Pix recomeça do valor atual', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?todas=1': [],
      'GET /financeiro/chaves-pix/?todas=1': [PIX],
    })
    const user = userEvent.setup()
    abrir('/configuracao/financeiro')
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const primeira = edicao('Salvar chave')
    await user.selectOptions(primeira.getByLabelText('Tipo da chave'), 'TELEFONE')
    for (const campo of ['Chave', 'Nome do recebedor', 'Cidade']) {
      await user.clear(primeira.getByLabelText(campo))
      await user.type(primeira.getByLabelText(campo), 'outra')
    }

    await user.click(screen.getByRole('button', { name: 'Desistir' }))
    await user.click(screen.getByRole('button', { name: 'Editar' }))

    const segunda = edicao('Salvar chave')
    expect(segunda.getByLabelText('Tipo da chave')).toHaveValue('EMAIL')
    expect(segunda.getByLabelText('Chave')).toHaveValue('pix@clube.org.br')
    expect(segunda.getByLabelText('Nome do recebedor')).toHaveValue('CLUBE ATLETICO')
    expect(segunda.getByLabelText('Cidade')).toHaveValue('SAO PAULO')
  })

  it('a chave Pix que mudou na lista abre com o valor novo', async () => {
    let padrao = false
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?todas=1': [],
      'GET /financeiro/chaves-pix/?todas=1': () => [
        padrao ? { ...PIX, padrao, chave: 'nova@clube.org.br' } : PIX,
      ],
      'POST /financeiro/chaves-pix/pix-1/marcar-padrao/': () => {
        padrao = true
        return { ...PIX, padrao }
      },
    })
    const user = userEvent.setup()
    abrir('/configuracao/financeiro')
    await user.click(await screen.findByRole('button', { name: 'Marcar padrão' }))
    await confirmarNoDialogo(user, 'Marcar padrão')
    await waitFor(() => expect(screen.getByText(/nova@clube\.org\.br/)).toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Editar' }))

    expect(edicao('Salvar chave').getByLabelText('Chave')).toHaveValue('nova@clube.org.br')
  })

  it('a recorrência recomeça do valor atual', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?natureza=ENTRADA': [
        MENSALIDADE,
        { ...MENSALIDADE, id: 'cat-2', nome: 'Diversos' },
      ],
      'GET /financeiro/recorrencias/': [recorrencia()],
      'GET /financeiro/suspensoes/': [],
    })
    const user = userEvent.setup()
    abrir('/recorrencias')
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const primeira = edicao('Salvar')
    await user.selectOptions(primeira.getByLabelText('Categoria'), 'cat-2')
    for (const campo of ['Descrição', 'Valor (R$)', 'Dia do vencimento']) {
      await user.clear(primeira.getByLabelText(campo))
      await user.type(primeira.getByLabelText(campo), '7')
    }

    await user.click(screen.getByRole('button', { name: 'Desistir' }))
    await user.click(screen.getByRole('button', { name: 'Editar' }))

    const segunda = edicao('Salvar')
    expect(segunda.getByLabelText('Categoria')).toHaveValue('cat-1')
    expect(segunda.getByLabelText('Descrição')).toHaveValue('Mensalidade padrão')
    expect(segunda.getByLabelText('Valor (R$)')).toHaveValue('100.00')
    expect(segunda.getByLabelText('Dia do vencimento')).toHaveValue(10)
  })

  it('o comentário recomeça do texto atual', async () => {
    const comentario = {
      id: 'co-1',
      texto: 'Combinado',
      situacao: 'VISIVEL',
      autor: { id: 'u-0', nome: 'Ana Admin' },
      criado_em: AGORA,
      editado: false,
      oculto: null,
      acoes: ['editar_comentario'],
    }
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
        total_de_comentarios: 1,
        acoes: [],
      },
      'GET /comunicacao/comunicados/k1/comentarios/': { itens: [comentario], tem_mais: false },
    })
    const user = userEvent.setup()
    abrir('/feed/k1')
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.type(screen.getByLabelText('Editar comentário'), ' e abandonado')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    await user.click(screen.getByRole('button', { name: 'Editar' }))

    expect(screen.getByLabelText('Editar comentário')).toHaveValue('Combinado')
  })
})
