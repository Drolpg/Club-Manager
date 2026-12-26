import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from './App'
import { DIRETOR, SEM_GOOGLE, erro, simularApi } from './test/api'

const BIA = { id: 'u-1', nome: 'Bia Diretora' }
const CAIO = { id: 'u-2', nome: 'Caio Eventos' }

const MENSAGEM_DO_EVENTO = 'A data em que o evento aconteceu não pode estar no futuro.'
const MENSAGEM_DA_ATA = 'A data da reunião não pode estar no futuro.'

function comPermissoes(...codigos: string[]) {
  return {
    'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
    'GET /permissoes/minhas/': {
      cargo: { id: 'ca-1', nome: 'Diretor', ativo: true },
      setores: [],
      permissoes: codigos.map((codigo) => ({ codigo, nome: codigo, origens: [] })),
    },
    'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
    ...SEM_GOOGLE,
  }
}

function evento(extra: Record<string, unknown> = {}) {
  return {
    id: 'ev-1',
    titulo: 'Amistoso',
    descricao: '',
    inicio: '2026-11-12T19:30:00-03:00',
    local: 'Campo',
    categoria_id: 'cat-1',
    categoria_nome: 'Jogo',
    envolve_custo: false,
    situacao: 'PUBLICADO',
    criado_em: '2026-11-20T10:00:00-03:00',
    proponente: BIA,
    solicitacao_do_evento: { id: 'sol-1', situacao: 'APROVADA' },
    orcamento: null,
    presencas: { vou: [CAIO], nao_vou: [], sem_resposta: [BIA], minha: null },
    realizacao: null,
    cancelamento: null,
    acoes: [],
    ...extra,
  }
}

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
    criada_em: '2026-11-20T10:00:00Z',
    atualizada_em: '2026-11-20T10:00:00Z',
    versoes: [],
    acoes: [],
  }
}

function abrir(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

describe('mensagem do erro DATA_FUTURA', () => {
  it('mostra a mensagem da API ao confirmar a realização de um evento com data futura', async () => {
    simularApi({
      ...comPermissoes(),
      'GET /eventos/ev-1/': evento({ acoes: ['confirmar_realizacao'] }),
      'GET /eventos/ev-1/historico/': [],
      'GET /aprovacoes/solicitacoes/sol-1/': solicitacao('APROVADA'),
      'POST /eventos/ev-1/realizar/': erro(422, 'DATA_FUTURA', MENSAGEM_DO_EVENTO),
    })
    const user = userEvent.setup()

    abrir('/eventos/ev-1')

    const secao = await screen.findByRole('region', { name: 'Solicitação do evento' })
    expect(await within(secao).findByText(/Aprovada/)).toBeInTheDocument()
    const formulario = screen.getByRole('form', { name: 'Confirmar realização' })
    await user.click(within(formulario).getByRole('button', { name: 'Confirmar realização' }))

    const alerta = await within(formulario).findByRole('alert')
    expect(alerta).toHaveTextContent(MENSAGEM_DO_EVENTO)
    expect(alerta).not.toHaveTextContent(MENSAGEM_DA_ATA)
  })

  it('mostra a mensagem da API ao registrar uma ata com data futura', async () => {
    simularApi({
      ...comPermissoes('comunicacao.registrar_atas'),
      'GET /comunicacao/categorias/': [{ id: 'c-1', nome: 'Institucional', ativa: true }],
      'GET /comunicacao/documentos/': { itens: [], tem_mais: false },
      'POST /comunicacao/documentos/atas/': erro(422, 'DATA_FUTURA', MENSAGEM_DA_ATA),
    })
    const user = userEvent.setup()

    abrir('/documentos')

    const formulario = await screen.findByRole('form', { name: 'Registrar ata' })
    await user.click(within(formulario).getByRole('button', { name: 'Registrar ata' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(MENSAGEM_DA_ATA)
  })
})
