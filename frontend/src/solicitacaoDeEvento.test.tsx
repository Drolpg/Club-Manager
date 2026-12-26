import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { dataEHora } from './formatos'
import { simularApi } from './test/api'
import { COMO_ADMIN, evento } from './test/dados'
import { abrirComEndereco } from './test/navegar'

const INICIO = '2026-12-05T19:00:00-03:00'
const BIA = { id: 'u-1', nome: 'Bia Diretora' }
const CONTEUDO = {
  evento_id: 'ev-1',
  titulo: 'Festa da base',
  descricao: 'Encerramento do ano.',
  inicio: INICIO,
  local: 'Salão',
  categoria_id: 'cat-1',
  categoria_nome: 'Confraternização',
  envolve_custo: true,
}

function solicitacao(conteudo: unknown, tipo = 'eventos.evento', decisao: unknown = null) {
  return {
    id: 's-1',
    tipo,
    tipo_nome: 'Evento',
    tem_valor: false,
    situacao: 'EM_ANALISE',
    solicitante: BIA,
    aprovador_indicado: null,
    numero_da_versao_atual: 1,
    criada_em: INICIO,
    atualizada_em: INICIO,
    acoes: [],
    versoes: [
      {
        numero: 1,
        conteudo,
        valor: null,
        resumo: 'Festa da base',
        autor: BIA,
        justificativa: '',
        criada_em: INICIO,
        decisao,
      },
    ],
  }
}

async function abrirVersao(detalhe: unknown) {
  simularApi({
    ...COMO_ADMIN,
    'GET /aprovacoes/solicitacoes/s-1/': detalhe,
    'GET /aprovacoes/solicitacoes/s-1/historico/': [],
  })
  abrirComEndereco('/solicitacoes/s-1')
  return await screen.findByRole('region', { name: 'Versão 1' })
}

afterEach(() => vi.unstubAllGlobals())

describe('solicitação de evento', () => {
  it('mostra o conteúdo com nomes de gente e o caminho para o evento', async () => {
    const versao = await abrirVersao(solicitacao(CONTEUDO))
    const itens = within(versao)
      .getAllByRole('term')
      .map((dt) => [dt.textContent, dt.nextElementSibling?.textContent])
    expect(itens).toEqual(
      expect.arrayContaining([
        ['Título', 'Festa da base'],
        ['Descrição', 'Encerramento do ano.'],
        ['Data e hora', dataEHora.format(new Date(INICIO))],
        ['Local', 'Salão'],
        ['Categoria', 'Confraternização'],
        ['Custo', 'Envolve custo'],
      ]),
    )
    expect(versao).not.toHaveTextContent(/evento_id|categoria_id|cat-1|2026-12-05T/)
    const link = within(versao).getByRole('link', { name: 'Abrir o evento' })
    expect(link).toHaveAttribute('href', '/eventos/ev-1')
  })

  it('diz quando é sem custo e não mostra a descrição vazia', async () => {
    const versao = await abrirVersao(solicitacao({ ...CONTEUDO, envolve_custo: false, descricao: '' }))
    expect(versao).toHaveTextContent('Sem custo')
    expect(within(versao).queryByText('Descrição')).not.toBeInTheDocument()
  })

  it.each([
    ['o conteúdo incompleto', { titulo: 'Só o título' }, 'eventos.evento'],
    ['a data que não é data', { ...CONTEUDO, inicio: 'amanhã' }, 'eventos.evento'],
    ['outro tipo', CONTEUDO, 'teste.pedido'],
  ])('%s segue na forma genérica', async (_caso, conteudo, tipo) => {
    const versao = await abrirVersao(solicitacao(conteudo, tipo))
    expect(within(versao).getByText('titulo')).toBeInTheDocument()
  })

  it('texto com marcação aparece como texto', async () => {
    const versao = await abrirVersao(solicitacao({ ...CONTEUDO, local: '<b>Salão</b>' }))
    expect(within(versao).getByText('<b>Salão</b>')).toBeInTheDocument()
  })

  it.each([
    ['APROVAR', 'Aprovada'],
    ['CONTESTAR', 'Contestada'],
    ['RECUSAR', 'Recusada'],
  ])('na tela do evento, a decisão %s aparece em português', async (tipo, rotulo) => {
    const decisao = {
      tipo,
      aprovador: BIA,
      motivo_id: 'm-1',
      motivo_texto: 'Data livre',
      texto: '',
      mensagem: '',
      teto_sugerido: null,
      aprovacao_propria: false,
      criada_em: INICIO,
    }
    simularApi({
      ...COMO_ADMIN,
      'GET /eventos/ev-1/': evento(),
      'GET /eventos/ev-1/historico/': [],
      'GET /aprovacoes/solicitacoes/sol-1/': solicitacao(CONTEUDO, 'eventos.evento', decisao),
    })
    abrirComEndereco('/eventos/ev-1')
    expect(await screen.findByText(`Versão 1: ${rotulo} por Bia Diretora — Data livre`)).toBeInTheDocument()
  })
})
