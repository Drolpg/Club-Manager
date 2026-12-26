import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SLOTS_DE_ICONE } from './api/marca'
import { ProvedorDeMarca, useMarca } from './marca'
import { simularApi } from './test/api'
import { IconeModulo } from './ui/Icones'

function limpaAmbienteMarca() {
  localStorage.removeItem('cm_tema')
  document.documentElement.removeAttribute('data-tema')
  document.documentElement.removeAttribute('style')
  document.title = 'Club Manager'
  document.querySelectorAll('link[rel="icon"]').forEach((el) => el.remove())
}

function PainelDeTeste() {
  const { marca, temaAtual, alterarTemaLocal } = useMarca()
  return (
    <div>
      <p data-testid="nome-clube">{marca.nome_do_clube}</p>
      <p data-testid="tema-atual">{temaAtual}</p>
      <button type="button" onClick={() => alterarTemaLocal('escuro')}>
        Tema escuro
      </button>
      <button type="button" onClick={() => alterarTemaLocal('neutro')}>
        Tema neutro
      </button>
      <button type="button" onClick={() => alterarTemaLocal('claro')}>
        Tema claro
      </button>
      {SLOTS_DE_ICONE.map((slot) => (
        <span key={slot} data-testid={`slot-${slot}`}>
          <IconeModulo slot={slot} />
        </span>
      ))}
    </div>
  )
}

const MARCA_CUSTOM = {
  nome_do_clube: 'Atlético Modelo',
  cor_primaria: '#C8102E',
  cor_secundaria: '#111827',
  cor_acento: '#D97706',
  tema_padrao: 'escuro' as const,
  escudo_url: '/api/v1/marca/ativos/11111111-1111-7111-8111-111111111111/',
  simbolo_secundario_url: null,
  icones: {
    inicio: '/api/v1/marca/ativos/22222222-2222-7222-8222-222222222222/',
    aprovacoes: null,
    financeiro: null,
    eventos: null,
    comunicacao: null,
    relatorios: null,
  },
  temas: {
    claro: {
      '--fundo': '#F8FAFC',
      '--superficie': '#FFFFFF',
      '--superficie-sutil': '#F1F5F9',
      '--borda': '#CBD5E1',
      '--texto': '#0F172A',
      '--texto-suave': '#475569',
      '--ok': '#15803D',
      '--aviso': '#B45309',
      '--erro': '#B91C1C',
      '--marca-primaria': '#C8102E',
      '--marca-primaria-hover': '#A30D25',
      '--texto-sobre-primaria': '#FFFFFF',
      '--marca-secundaria': '#111827',
      '--texto-sobre-secundaria': '#FFFFFF',
      '--marca-acento': '#B45309',
      '--texto-sobre-acento': '#FFFFFF',
      '--marca-superficie-destaque': '#FCE8EC',
    },
    escuro: {
      '--fundo': '#0B1120',
      '--superficie': '#111827',
      '--superficie-sutil': '#1E293B',
      '--borda': '#334155',
      '--texto': '#F8FAFC',
      '--texto-suave': '#CBD5E1',
      '--ok': '#4ADE80',
      '--aviso': '#FBBF24',
      '--erro': '#F87171',
      '--marca-primaria': '#F87171',
      '--marca-primaria-hover': '#FCA5A5',
      '--texto-sobre-primaria': '#0F172A',
      '--marca-secundaria': '#9CA3AF',
      '--texto-sobre-secundaria': '#0F172A',
      '--marca-acento': '#FBBF24',
      '--texto-sobre-acento': '#0F172A',
      '--marca-superficie-destaque': '#2A1822',
    },
    neutro: {
      '--fundo': '#F4F4F5',
      '--superficie': '#FFFFFF',
      '--superficie-sutil': '#E4E4E7',
      '--borda': '#D4D4D8',
      '--texto': '#18181B',
      '--texto-suave': '#52525B',
      '--ok': '#15803D',
      '--aviso': '#B45309',
      '--erro': '#B91C1C',
      '--marca-primaria': '#A13A4A',
      '--marca-primaria-hover': '#88303E',
      '--texto-sobre-primaria': '#FFFFFF',
      '--marca-secundaria': '#111827',
      '--texto-sobre-secundaria': '#FFFFFF',
      '--marca-acento': '#9C621D',
      '--texto-sobre-acento': '#FFFFFF',
      '--marca-superficie-destaque': '#F5EDEE',
    },
  },
  avisos_contraste: [],
}

afterEach(() => {
  vi.unstubAllGlobals()
  limpaAmbienteMarca()
})

describe('ProvedorDeMarca e Icones', () => {
  it('CA-21: consulta GET /marca/ uma vez, aplica tokens CSS e favicon e cai no neutro em 404', async () => {
    const chamadas = simularApi({ 'GET /marca/': MARCA_CUSTOM })
    const { unmount } = render(
      <ProvedorDeMarca>
        <PainelDeTeste />
      </ProvedorDeMarca>,
    )

    expect(await screen.findByText('Atlético Modelo')).toBeInTheDocument()
    expect(chamadas.filter((c) => c.metodo === 'GET' && c.caminho === '/marca/')).toHaveLength(1)
    expect(document.documentElement.dataset.tema).toBe('escuro')
    expect(document.documentElement.style.getPropertyValue('--marca-primaria')).toBe('#F87171')
    expect(document.title).toBe('Atlético Modelo')
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    expect(favicon?.getAttribute('href')).toBe(MARCA_CUSTOM.escudo_url)
    unmount()

    limpaAmbienteMarca()
    simularApi({})
    render(
      <ProvedorDeMarca>
        <PainelDeTeste />
      </ProvedorDeMarca>,
    )
    await waitFor(() => {
      expect(screen.getByTestId('nome-clube')).toHaveTextContent('Club Manager')
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(document.documentElement.dataset.tema).toBe('claro')
    expect(document.documentElement.style.getPropertyValue('--marca-primaria')).toBe('#1D4ED8')
    expect(document.documentElement.style.getPropertyValue('--marca-secundaria')).toBe('#334155')
    expect(document.documentElement.style.getPropertyValue('--marca-acento')).toBe('#0369A1')
  })

  it('a cor que a API não manda vem da cópia neutra do mesmo tema, e não da do claro', async () => {
    simularApi({ 'GET /marca/': MARCA_CUSTOM })
    render(
      <ProvedorDeMarca>
        <PainelDeTeste />
      </ProvedorDeMarca>,
    )

    await waitFor(() => expect(screen.getByTestId('tema-atual')).toHaveTextContent('escuro'))
    const estilo = document.documentElement.style
    expect(estilo.getPropertyValue('--cartao-fundo')).toBe('#11131C')
    expect(estilo.getPropertyValue('--marca-primaria')).toBe('#F87171')
  })

  it('CA-22: alterna temas localmente, atualiza tokens e persiste no localStorage', async () => {
    simularApi({ 'GET /marca/': MARCA_CUSTOM })
    const user = userEvent.setup()

    render(
      <ProvedorDeMarca>
        <PainelDeTeste />
      </ProvedorDeMarca>,
    )

    await waitFor(() => expect(screen.getByTestId('tema-atual')).toHaveTextContent('escuro'))
    await user.click(screen.getByRole('button', { name: 'Tema neutro' }))

    expect(screen.getByTestId('tema-atual')).toHaveTextContent('neutro')
    expect(localStorage.getItem('cm_tema')).toBe('neutro')
    expect(document.documentElement.dataset.tema).toBe('neutro')
    expect(document.documentElement.style.getPropertyValue('--marca-primaria')).toBe('#A13A4A')

    await user.click(screen.getByRole('button', { name: 'Tema claro' }))
    expect(localStorage.getItem('cm_tema')).toBe('claro')
    expect(document.documentElement.style.getPropertyValue('--marca-primaria')).toBe('#C8102E')
  })

  it('CA-23: Icones renderiza img quando vinculado e svg interno quando vazio', async () => {
    simularApi({ 'GET /marca/': MARCA_CUSTOM })
    render(
      <ProvedorDeMarca>
        <PainelDeTeste />
      </ProvedorDeMarca>,
    )

    await screen.findByText('Atlético Modelo')
    const slotInicio = screen.getByTestId('slot-inicio')
    const img = slotInicio.querySelector('img')
    expect(img).not.toBeNull()
    expect(img?.getAttribute('src')).toBe(MARCA_CUSTOM.icones.inicio)
    expect(slotInicio.querySelector('svg')).toBeNull()

    const slotFinanceiro = screen.getByTestId('slot-financeiro')
    expect(slotFinanceiro.querySelector('img')).toBeNull()
    expect(slotFinanceiro.querySelector('svg')).not.toBeNull()
  })
})
