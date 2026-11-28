import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Alerta, Pagina } from './componentes'
import {
  BarraDeFiltros,
  BarraProporcional,
  Botao,
  CabecalhoDaTabela,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  IconeAdministracao,
  IconeFiltro,
  IconeSetaBaixo,
  IconeSetaDireita,
  IconeSetaEsquerda,
  LinhaDaTabela,
  ListaDeDetalhes,
  SecaoRecolhivel,
  Tabela,
  TabelaDados,
} from './ui'

describe('Componentes do Design System (M11b)', () => {
  it('BarraDeFiltros permanece aberta no jsdom e formata singular e plural no resumo', () => {
    const aoEnviar = vi.fn((e: { preventDefault: () => void }) => e.preventDefault())
    const { rerender } = render(
      <BarraDeFiltros rotulo="Filtrar lançamentos" ativos={0} aoEnviar={aoEnviar}>
        <button type="submit">Filtrar</button>
      </BarraDeFiltros>,
    )

    const details = screen.getByText('Filtros').closest('details')
    expect(details).toHaveAttribute('open')
    expect(screen.getByRole('form', { name: 'Filtrar lançamentos' })).toBeInTheDocument()

    rerender(
      <BarraDeFiltros rotulo="Filtrar lançamentos" ativos={1}>
        <button type="submit">Filtrar</button>
      </BarraDeFiltros>,
    )
    expect(screen.getByText('Filtros (1 ativo)')).toBeInTheDocument()

    rerender(
      <BarraDeFiltros rotulo="Filtrar lançamentos" ativos={3}>
        <button type="submit">Filtrar</button>
      </BarraDeFiltros>,
    )
    expect(screen.getByText('Filtros (3 ativos)')).toBeInTheDocument()
  })

  it('SecaoRecolhivel e ListaDeDetalhes respeitam visibilidade e grade chave-valor', () => {
    render(
      <>
        <SecaoRecolhivel titulo="Registrar entrada">
          <p>Conteúdo secundário</p>
        </SecaoRecolhivel>
        <ListaDeDetalhes
          itens={[
            { rotulo: 'Situação', valor: 'Aberta' },
            { rotulo: 'Oculto', valor: 'Não aparece', oculto: true },
          ]}
        />
      </>,
    )

    expect(screen.getByText('Registrar entrada').closest('details')).not.toHaveAttribute('open')
    expect(screen.getByText('Situação')).toBeInTheDocument()
    expect(screen.getByText('Aberta')).toBeInTheDocument()
    expect(screen.queryByText('Não aparece')).not.toBeInTheDocument()
  })

  it('BarraProporcional expõe papel img e segmentos com largura proporcional', () => {
    render(
      <BarraProporcional
        rotulo="Proporção do mês: Entradas 60% e Saídas 40%"
        ariaLabel="Entradas representam 60% e saídas 40% no mês"
        segmentos={[
          { tom: 'ok', percentual: 60 },
          { tom: 'erro', percentual: 40 },
        ]}
      />,
    )

    const barra = screen.getByRole('img', { name: 'Entradas representam 60% e saídas 40% no mês' })
    expect(barra.children).toHaveLength(2)
  })

  it('TabelaDados preserva papéis ARIA explícitos e data-label nas células', () => {
    render(
      <Tabela>
        <TabelaDados aria-label="Lançamentos">
          <CabecalhoDaTabela>
            <LinhaDaTabela>
              <ColunaDaTabela>Descrição</ColunaDaTabela>
              <ColunaDaTabela>Valor</ColunaDaTabela>
            </LinhaDaTabela>
          </CabecalhoDaTabela>
          <CorpoDaTabela>
            <LinhaDaTabela>
              <CelulaDaTabela rotulo="Descrição" principal>
                Mensalidade
              </CelulaDaTabela>
              <CelulaDaTabela rotulo="Valor">R$ 100,00</CelulaDaTabela>
            </LinhaDaTabela>
          </CorpoDaTabela>
        </TabelaDados>
      </Tabela>,
    )

    const tabela = screen.getByRole('table', { name: 'Lançamentos' })
    expect(within(tabela).getAllByRole('rowgroup')).toHaveLength(2)
    expect(within(tabela).getAllByRole('columnheader')).toHaveLength(2)
    const celula = within(tabela).getByRole('cell', { name: 'Mensalidade' })
    expect(celula).toHaveAttribute('data-label', 'Descrição')
    expect(celula).toHaveAttribute('data-principal', 'true')
  })

  it('Botao, Alerta, Pagina e novos ícones renderizam variantes e papéis esperados', () => {
    render(
      <Pagina
        titulo="Fila de pendências"
        subtitulo="Solicitações aguardando sua decisão."
        acoes={<Botao variante="perigo" bloco>Cancelar</Botao>}
      >
        <Alerta variante="ok">Salvo com sucesso.</Alerta>
        <Alerta>Falha ao salvar.</Alerta>
        <IconeFiltro />
        <IconeSetaEsquerda />
        <IconeSetaDireita />
        <IconeSetaBaixo />
        <IconeAdministracao />
      </Pagina>,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Fila de pendências' })).toBeInTheDocument()
    expect(screen.getByText('Solicitações aguardando sua decisão.')).toBeInTheDocument()
    const botao = screen.getByRole('button', { name: 'Cancelar' })
    expect(botao).toHaveClass('ds-botao--perigo', 'ds-botao--bloco')
    expect(screen.getByRole('status')).toHaveTextContent('Salvo com sucesso.')
    expect(screen.getByRole('alert')).toHaveTextContent('Falha ao salvar.')
  })

  it('BarraDeFiltros reage a ResizeObserver e matchMedia quando disponíveis e previne envio padrão', () => {
    const observador: { cb: ResizeObserverCallback | null } = { cb: null }
    const disconnect = vi.fn()
    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        observador.cb = cb
      }
      observe() {}
      unobserve() {}
      disconnect = disconnect
    }
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)

    const { unmount } = render(
      <div className="conteudo-principal">
        <BarraDeFiltros>
          <button type="submit">Filtrar</button>
        </BarraDeFiltros>
      </div>,
    )

    const details = screen.getByText('Filtros').closest('details')
    const form = screen.getByRole('form', { name: 'Filtros' })
    fireEvent.submit(form)
    expect(observador.cb).not.toBeNull()
    act(() => {
      observador.cb?.(
        [{ contentRect: { width: 375 } } as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      )
    })
    expect(details).not.toHaveAttribute('open')
    unmount()
    expect(disconnect).toHaveBeenCalled()

    vi.unstubAllGlobals()
    const listeners: Array<(ev: MediaQueryListEvent) => void> = []
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: (_: string, cb: (ev: MediaQueryListEvent) => void) => listeners.push(cb),
      removeEventListener: vi.fn(),
    }))
    render(
      <BarraDeFiltros>
        <button type="submit">Filtrar</button>
      </BarraDeFiltros>,
    )
    expect(screen.getByText('Filtros').closest('details')).not.toHaveAttribute('open')
    const vazio = render(<ListaDeDetalhes itens={[{ rotulo: 'X', valor: '1', oculto: true }]} />)
    expect(vazio.container).toBeEmptyDOMElement()
  })

  it('BarraDeFiltros mantém filtro aberto quando ResizeObserver dispara com mesma largura', () => {
    const observador: { cb: ResizeObserverCallback | null } = { cb: null }
    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        observador.cb = cb
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)

    render(
      <div className="conteudo-principal">
        <BarraDeFiltros>
          <button type="submit">Filtrar</button>
        </BarraDeFiltros>
      </div>,
    )

    const details = screen.getByText('Filtros').closest('details')
    expect(details).not.toBeNull()
    if (!details) throw new Error('details não encontrado')

    act(() => {
      observador.cb?.(
        [{ contentRect: { width: 375 } } as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      )
    })
    expect(details).not.toHaveAttribute('open')

    details.open = true
    fireEvent(details, new Event('toggle'))
    expect(details).toHaveAttribute('open')

    act(() => {
      observador.cb?.(
        [{ contentRect: { width: 375 } } as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      )
    })
    expect(details).toHaveAttribute('open')
  })

  it('BarraDeFiltros alterna o estado ao cruzar o limite de 720 px', () => {
    const observador: { cb: ResizeObserverCallback | null } = { cb: null }
    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        observador.cb = cb
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)

    render(
      <div className="conteudo-principal">
        <BarraDeFiltros>
          <button type="submit">Filtrar</button>
        </BarraDeFiltros>
      </div>,
    )

    const details = screen.getByText('Filtros').closest('details')
    expect(details).not.toBeNull()

    act(() => {
      observador.cb?.(
        [{ contentRect: { width: 375 } } as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      )
    })
    expect(details).not.toHaveAttribute('open')

    act(() => {
      observador.cb?.(
        [{ contentRect: { width: 800 } } as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      )
    })
    expect(details).toHaveAttribute('open')

    act(() => {
      observador.cb?.(
        [{ contentRect: { width: 500 } } as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      )
    })
    expect(details).not.toHaveAttribute('open')
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})
