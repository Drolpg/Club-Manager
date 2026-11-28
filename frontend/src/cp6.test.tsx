import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { ADMIN, SEM_GOOGLE, simularApi } from './test/api'

const BASE_ADMIN = {
  'GET /acesso/sessao/': { usuario: ADMIN },
  'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
  ...SEM_GOOGLE,
}

function abrir(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('CP6: Eventos, comunicação, relatórios e administração', () => {
  it('exibe dia por extenso e estado vazio preservado no Calendário', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-15T12:00:00-03:00') })
    simularApi({
      ...BASE_ADMIN,
      'GET /eventos/calendario/?mes=2026-10': [
        {
          id: 'ev-1',
          titulo: 'Assembleia Geral',
          inicio: '2026-10-15T19:30:00-03:00',
          local: 'Sede',
          categoria_nome: 'Assembleia',
          situacao: 'PUBLICADO',
        },
      ],
      'GET /eventos/calendario/?mes=2026-11': [],
    })
    const user = userEvent.setup()

    const { container } = abrir('/eventos')

    expect(await screen.findByText('Assembleia Geral')).toBeInTheDocument()
    const comEvento = container.querySelector('.calendario-dia.com-evento')
    expect(comEvento).not.toBeNull()
    expect(comEvento?.querySelector('.calendario-dia-extenso')?.textContent).toContain('Qui, 15/10/2026')
    expect(comEvento?.classList.contains('hoje')).toBe(true)

    await user.click(screen.getByRole('button', { name: /Próximo mês/ }))
    expect(await screen.findByText('Nenhum evento neste mês.')).toBeInTheDocument()
  })

  it('aplica variantes aprovadas e estado marcado em DetalheDoEvento', async () => {
    simularApi({
      ...BASE_ADMIN,
      'GET /eventos/ev-1/': {
        id: 'ev-1',
        titulo: 'Jantar do Clube',
        descricao: 'Encontro anual dos diretores.',
        inicio: '2026-10-20T20:00:00-03:00',
        local: 'Salão Principal',
        categoria_id: 'cat-1',
        categoria_nome: 'Social',
        envolve_custo: false,
        situacao: 'PUBLICADO',
        criado_em: '2026-10-01T10:00:00-03:00',
        proponente: { id: ADMIN.id, nome: ADMIN.nome },
        solicitacao_do_evento: { id: 'sol-1', situacao: 'APROVADA' },
        orcamento: null,
        presencas: {
          vou: [{ id: ADMIN.id, nome: ADMIN.nome }],
          nao_vou: [],
          sem_resposta: [],
          minha: 'VOU',
        },
        realizacao: null,
        cancelamento: null,
        acoes: ['reabrir', 'confirmar_realizacao', 'cancelar', 'responder_presenca'],
      },
      'GET /eventos/ev-1/historico/': [],
    })

    abrir('/eventos/ev-1')

    expect(await screen.findByRole('button', { name: 'Confirmar realização' })).toHaveClass(
      'ds-botao--primario',
    )
    expect(screen.getByRole('button', { name: 'Cancelar evento' })).toHaveClass('ds-botao--perigo')
    expect(screen.getByRole('button', { name: 'Reabrir evento' })).toHaveClass('ds-botao--secundario')

    const vou = screen.getByRole('button', { name: 'Vou' })
    const naoVou = screen.getByRole('button', { name: 'Não vou' })
    expect(vou).toHaveClass('ds-botao--secundario', 'marcado')
    expect(vou).toHaveAttribute('aria-pressed', 'true')
    expect(naoVou).toHaveClass('ds-botao--secundario')
    expect(naoVou).toHaveAttribute('aria-pressed', 'false')
  })

  it('aplica variantes em DetalheDoComunicado e Republicar em Despublicados', async () => {
    simularApi({
      ...BASE_ADMIN,
      'GET /comunicacao/comunicados/com-1/': {
        id: 'com-1',
        tipo: 'COMUNICADO',
        titulo: 'Convocação extraordinária',
        texto: 'Pauta financeira do trimestre.',
        autor: { id: ADMIN.id, nome: ADMIN.nome },
        situacao: 'PUBLICADO',
        fixado: false,
        fixado_em: null,
        publicado_em: '2026-10-10T10:00:00-03:00',
        editado: false,
        editado_em: null,
        despublicado: null,
        documentos: [],
        reacoes: {
          contagem: { CIENTE: 0, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 },
          minha: null,
        },
        total_de_comentarios: 1,
        acoes: ['despublicar', 'fixar', 'reagir', 'comentar'],
      },
      'GET /comunicacao/comunicados/com-1/comentarios/': {
        itens: [
          {
            id: 'cm-1',
            autor: { id: 'u-2', nome: 'Carlos Diretor' },
            texto: 'Confirmado.',
            situacao: 'VISIVEL',
            criado_em: '2026-10-10T11:00:00-03:00',
            editado: false,
            editado_em: null,
            oculto: null,
            acoes: ['ocultar_comentario'],
          },
        ],
        tem_mais: false,
      },
      'GET /comunicacao/comunicados/despublicados/': {
        itens: [
          {
            id: 'com-2',
            tipo: 'COMUNICADO',
            titulo: 'Aviso arquivado',
            texto: 'Texto antigo.',
            autor: { id: ADMIN.id, nome: ADMIN.nome },
            situacao: 'DESPUBLICADO',
            fixado: false,
            fixado_em: null,
            publicado_em: '2026-10-05T09:00:00-03:00',
            editado: false,
            editado_em: null,
            despublicado: {
              em: '2026-10-06T09:00:00-03:00',
              por: { id: ADMIN.id, nome: ADMIN.nome },
              motivo: 'Superado',
            },
            documentos: [],
            reacoes: {
              contagem: { CIENTE: 0, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 },
              minha: null,
            },
            total_de_comentarios: 0,
            acoes: ['republicar'],
          },
        ],
        tem_mais: false,
      },
    })

    const primeira = abrir('/feed/com-1')
    expect(await screen.findByRole('button', { name: 'Comentar' })).toHaveClass('ds-botao--primario')
    expect(screen.getByRole('button', { name: 'Despublicar' })).toHaveClass('ds-botao--perigo')
    expect(await screen.findByRole('button', { name: 'Ocultar' })).toHaveClass('ds-botao--perigo')
    expect(screen.getByRole('button', { name: 'Fixar' })).toHaveClass('ds-botao--secundario')
    primeira.unmount()

    abrir('/feed/despublicados')
    expect(await screen.findByRole('button', { name: 'Republicar' })).toHaveClass('ds-botao--secundario')
  })

  it('usa Alerta ok para feedback e TabelaDados com data-label em Marca', async () => {
    simularApi({
      ...BASE_ADMIN,
      'GET /marca/': { ...MARCA_PADRAO_NEUTRA },
      'PUT /marca/': { ...MARCA_PADRAO_NEUTRA, nome_do_clube: 'Clube Atualizado' },
      'GET /marca/historico/': [
        {
          ator_id: ADMIN.id,
          acao: 'ATUALIZADA',
          item_tipo: 'MARCA',
          item_id: 'm-1',
          justificativa: 'Ajuste de paleta',
          dados: {},
          criado_em: '2026-10-12T15:00:00-03:00',
        },
      ],
    })
    const user = userEvent.setup()

    abrir('/admin/marca')

    const tabela = await screen.findByRole('table', { name: 'Histórico da marca' })
    const celula = within(tabela).getByText('Ajuste de paleta')
    expect(celula).toHaveAttribute('data-label', 'Justificativa')

    await user.click(screen.getByRole('button', { name: 'Salvar identidade' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Identidade salva com sucesso.')
  })

  it('organiza Permissões em duas colunas e usa TabelaDados em Admin', async () => {
    simularApi({
      ...BASE_ADMIN,
      'GET /permissoes/catalogo/': [
        { codigo: 'financeiro.ler', nome: 'Ver financeiro', descricao: 'Consulta lançamentos.' },
      ],
      'GET /permissoes/concessoes/': [],
      'GET /permissoes/cargos/': [{ id: 'c-1', nome: 'Presidente', ativo: true }],
      'GET /permissoes/setores/': [{ id: 's-1', nome: 'Diretoria', ativo: true }],
      'GET /acesso/usuarios/': [
        ADMIN,
        {
          id: 'u-2',
          nome: 'Bia Diretora',
          nome_de_usuario: 'bia',
          email: 'bia@exemplo.com',
          admin: false,
          situacao: 'ATIVO',
          tem_cargo: true,
        },
      ],
    })

    const permView = abrir('/admin/permissoes')
    expect(await screen.findByRole('heading', { name: 'Catálogo' })).toBeInTheDocument()
    expect(permView.container.querySelector('.permissoes-duas-colunas')).not.toBeNull()
    permView.unmount()

    abrir('/admin/usuarios')
    const bia = await screen.findByText('Bia Diretora')
    const tabela = screen.getByRole('table', { name: 'Usuários' })
    expect(bia.closest('td')).toHaveAttribute('data-label', 'Nome')
    expect(within(tabela).getByRole('button', { name: 'Desativar' })).toHaveClass('ds-botao--perigo')
  })
})
