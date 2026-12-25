import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { simularApi } from './test/api'
import { AGORA, BIA, COMO_ADMIN, evento } from './test/dados'
import { abrirComEndereco } from './test/navegar'

const CORRIGIR = 'Corrigir e reenviar o evento'

function solicitacao(situacao: string) {
  return {
    id: 'sol-1',
    tipo: 'eventos.evento',
    tipo_nome: 'Evento',
    tem_valor: false,
    situacao,
    solicitante: BIA,
    aprovador_indicado: null,
    numero_da_versao_atual: 1,
    criada_em: AGORA,
    atualizada_em: AGORA,
    acoes: [],
    versoes: [
      {
        numero: 1,
        conteudo: {
          evento_id: 'ev-1',
          titulo: 'Jogo',
          descricao: '',
          inicio: AGORA,
          local: 'Campo',
          categoria_id: 'cat-1',
          categoria_nome: 'Jogo',
          envolve_custo: false,
        },
        valor: null,
        resumo: 'Jogo',
        autor: BIA,
        justificativa: '',
        criada_em: AGORA,
        decisao: null,
      },
    ],
  }
}

function comEvento(situacao: string, acoes: string[]) {
  return simularApi({
    ...COMO_ADMIN,
    'GET /aprovacoes/solicitacoes/sol-1/': solicitacao(situacao),
    'GET /aprovacoes/solicitacoes/sol-1/historico/': [],
    'GET /eventos/ev-1/': evento({ acoes, solicitacao_do_evento: { id: 'sol-1', situacao } }),
    'GET /eventos/ev-1/historico/': [],
    'GET /eventos/referencias/': {
      categorias: [{ id: 'cat-1', nome: 'Jogo' }],
      aprovadores_eventos: [],
      precisa_indicar_aprovador: false,
      aprovadores_elegiveis: [],
    },
  })
}

afterEach(() => vi.unstubAllGlobals())

describe('evento contestado', () => {
  it('na solicitação, quem pode editar o evento tem o caminho para corrigir', async () => {
    comEvento('CONTESTADA', ['editar'])
    const endereco = abrirComEndereco('/solicitacoes/sol-1')
    await userEvent.click(await screen.findByRole('link', { name: CORRIGIR }))
    expect(endereco()).toBe('/eventos/ev-1/editar')
    // A edição diz o que acontece ao salvar.
    expect(await screen.findByText(/Ao salvar, o evento volta para a análise/)).toBeInTheDocument()
  })

  it('na tela do evento também', async () => {
    comEvento('CONTESTADA', ['editar'])
    abrirComEndereco('/eventos/ev-1')
    const link = await screen.findByRole('link', { name: CORRIGIR })
    expect(link).toHaveAttribute('href', '/eventos/ev-1/editar')
  })

  it('quem não pode editar não vê o caminho', async () => {
    const chamadas = comEvento('CONTESTADA', [])
    abrirComEndereco('/solicitacoes/sol-1')
    await screen.findByRole('region', { name: 'Versão 1' })
    await waitFor(() => expect(chamadas.some((c) => c.caminho === '/eventos/ev-1/')).toBe(true))
    expect(screen.queryByRole('link', { name: CORRIGIR })).not.toBeInTheDocument()
  })

  it('fora da contestação, nada muda e o evento nem é consultado', async () => {
    const chamadas = comEvento('EM_ANALISE', ['editar'])
    abrirComEndereco('/solicitacoes/sol-1')
    const versao = await screen.findByRole('region', { name: 'Versão 1' })
    expect(within(versao).getByRole('link', { name: 'Abrir o evento' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: CORRIGIR })).not.toBeInTheDocument()
    expect(chamadas.some((c) => c.caminho === '/eventos/ev-1/')).toBe(false)
  })
})
