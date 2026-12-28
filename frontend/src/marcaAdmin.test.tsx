import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { ADMIN, DIRETOR, SEM_GOOGLE, erro, simularApi } from './test/api'
import { confirmarNoDialogo } from './test/confirmar'

const RESUMO = { 'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null } }

function abrir(caminho = '/admin/marca') {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

const HISTORICO_INICIAL = [
  {
    ator_id: ADMIN.id,
    acao: 'MARCA_ATUALIZADA',
    item_tipo: 'marca.configuracao',
    item_id: 'cfg-1',
    justificativa: '',
    dados: { nome_do_clube: 'Club Manager' },
    criado_em: '2026-11-27T12:00:00-03:00',
  },
]

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem('cm_tema')
})

describe('Tela /admin/marca (CA-26)', () => {
  it('sem ícone enviado, cada módulo mostra o mesmo desenho do menu', async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: ADMIN },
      'GET /marca/': MARCA_PADRAO_NEUTRA,
      'GET /marca/historico/?limite=20': { itens: [], tem_mais: false },
      ...SEM_GOOGLE,
      ...RESUMO,
    })
    abrir('/admin/marca')
    const desenho = (elemento: Element | null | undefined) =>
      elemento?.querySelector('path')?.getAttribute('d')
    for (const [modulo, item] of [
      ['Início', 'Início'],
      ['Aprovações', 'Fila de pendências'],
      ['Financeiro', 'Lançamentos'],
      ['Eventos', 'Calendário'],
      ['Comunicação', 'Feed'],
      ['Relatórios', 'Relatórios'],
    ]) {
      const quadro = (await screen.findByText(`Ícone ${modulo}`)).parentElement
      const noMenu = desenho(screen.getByRole('link', { name: item }))
      expect(noMenu).toBeTruthy()
      expect(desenho(quadro)).toBe(noMenu)
    }
  })

  it('diretor sem marca.gerenciar é redirecionado para /', async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
      'GET /permissoes/minhas/': {
        cargo: { id: 'c-1', nome: 'Diretor', ativo: true },
        setores: [],
        permissoes: [],
      },
      'GET /marca/': MARCA_PADRAO_NEUTRA,
      ...SEM_GOOGLE,
      ...RESUMO,
    })

    abrir('/admin/marca')

    expect(await screen.findByText('Cargo: Diretor')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Personalização da marca' })).not.toBeInTheDocument()
  })

  it(
    'diretor com marca.gerenciar edita, envia ativo, vê aviso de contraste, restaura e lista histórico',
    async () => {
    const marcaComAviso = {
      ...MARCA_PADRAO_NEUTRA,
      nome_do_clube: 'Esporte Clube Teste',
      cor_primaria: '#FFFF00',
      escudo_url: '/api/v1/marca/ativos/at-1/',
      avisos_contraste: [
        {
          tema: 'claro',
          papel: 'primaria',
          cor_original: '#FFFF00',
          cor_ajustada: '#7A7A00',
          contraste: 4.52,
        },
      ],
    }

    const chamadas = simularApi({
      'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
      'GET /permissoes/minhas/': {
        cargo: { id: 'c-1', nome: 'Comunicação', ativo: true },
        setores: [],
        permissoes: [{ codigo: 'marca.gerenciar', nome: 'Gerenciar marca', origens: [] }],
      },
      'GET /marca/': MARCA_PADRAO_NEUTRA,
      'GET /marca/historico/?limite=20': { itens: HISTORICO_INICIAL, tem_mais: false },
      'POST /marca/ativos/': [
        201,
        {
          id: 'at-1',
          tipo: 'ESCUDO',
          mime: 'image/png',
          largura: 256,
          altura: 256,
          tamanho: 1024,
          url: '/api/v1/marca/ativos/at-1/',
        },
      ],
      'PUT /marca/': marcaComAviso,
      'POST /marca/restaurar/': MARCA_PADRAO_NEUTRA,
      ...SEM_GOOGLE,
      ...RESUMO,
    })
    const user = userEvent.setup({ applyAccept: false })

    abrir('/admin/marca')

    const campoNome = await screen.findByLabelText('Nome do clube')
    expect(campoNome).toHaveValue('Club Manager')
    expect(await screen.findByText('Marca atualizada')).toBeInTheDocument()

    // Alterna pré-visualização entre os 3 temas
    const previaGrupo = screen.getByRole('group', { name: 'Pré-visualização de tema' })
    await user.click(within(previaGrupo).getByRole('button', { name: 'Escuro' }))
    expect(within(previaGrupo).getByRole('button', { name: 'Escuro' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.click(within(previaGrupo).getByRole('button', { name: 'Neutro' }))
    expect(within(previaGrupo).getByRole('button', { name: 'Neutro' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    // Envia escudo via POST /marca/ativos/
    const arquivo = new File([new Uint8Array([137, 80, 78, 71])], 'escudo.png', { type: 'image/png' })
    const inputEscudo = screen.getByLabelText('Enviar Escudo')
    await user.upload(inputEscudo, arquivo)

    await waitFor(() => {
      expect(chamadas.some((c) => c.metodo === 'POST' && c.caminho === '/marca/ativos/')).toBe(true)
    })

    // Altera nome e cor, salva em PUT /marca/ e confere avisos_contraste
    await user.clear(campoNome)
    await user.type(campoNome, 'Esporte Clube Teste')
    const campoCorHex = screen.getByLabelText('Código hexadecimal da Cor primária')
    await user.clear(campoCorHex)
    await user.type(campoCorHex, '#FFFF00')

    await user.click(screen.getByRole('button', { name: 'Salvar identidade' }))

    expect(await screen.findByText(/#7A7A00/)).toBeInTheDocument()
    const putChamada = chamadas.find((c) => c.metodo === 'PUT' && c.caminho === '/marca/')
    expect(putChamada?.corpo).toMatchObject({
      nome_do_clube: 'Esporte Clube Teste',
      cor_primaria: '#FFFF00',
      escudo_id: 'at-1',
    })

    // Restaura padrão neutro em POST /marca/restaurar/
    const restaurar = screen.getByRole('button', { name: 'Restaurar padrão' })
    await waitFor(() => expect(restaurar).toBeEnabled())
    await user.click(restaurar)
    await confirmarNoDialogo(user, 'Restaurar padrão')

    await waitFor(() => {
      expect(chamadas.some((c) => c.metodo === 'POST' && c.caminho === '/marca/restaurar/')).toBe(true)
    })
    expect(screen.getByLabelText('Nome do clube')).toHaveValue('Club Manager')
  })

  it('admin vê feedback de erro quando upload de ativo é recusado pela API', async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: ADMIN },
      'GET /marca/': MARCA_PADRAO_NEUTRA,
      'GET /marca/historico/?limite=20': { itens: [], tem_mais: false },
      'POST /marca/ativos/': erro(400, 'VALIDATION_ERROR', 'Formato inválido.', {
        arquivo: ['Envie apenas PNG ou WebP válido.'],
      }),
      ...SEM_GOOGLE,
      ...RESUMO,
    })
    const user = userEvent.setup({ applyAccept: false })

    abrir('/admin/marca')

    const inputEscudo = await screen.findByLabelText('Enviar Escudo')
    const svg = new File(['<svg></svg>'], 'logo.svg', { type: 'image/svg+xml' })
    await user.upload(inputEscudo, svg)

    expect(await screen.findByRole('alert')).toHaveTextContent('Envie apenas PNG ou WebP válido.')
  })
})

describe('Feedback e histórico da marca', () => {
  it('usa Alerta ok para feedback e TabelaDados com data-label em Marca', async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: ADMIN },
      ...SEM_GOOGLE,
      ...RESUMO,
      'GET /marca/': { ...MARCA_PADRAO_NEUTRA },
      'PUT /marca/': { ...MARCA_PADRAO_NEUTRA, nome_do_clube: 'Clube Atualizado' },
      'GET /marca/historico/?limite=20': {
        itens: [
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
        tem_mais: false,
      },
    })
    const user = userEvent.setup()

    abrir('/admin/marca')

    const tabela = await screen.findByRole('table', { name: 'Histórico da marca' })
    const celula = within(tabela).getByText('Ajuste de paleta')
    expect(celula).toHaveAttribute('data-label', 'Justificativa')

    await user.click(screen.getByRole('button', { name: 'Salvar identidade' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Identidade salva com sucesso.')
  })
})
