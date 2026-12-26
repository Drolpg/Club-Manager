// A mesma lista pode estar aberta em duas abas, cada uma com o seu filtro. Trocar o filtro de uma limpa o que
// ninguém mais mostra, e não a consulta da outra, que deixaria de se atualizar.
import { InfiniteQueryObserver, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { SEM_FILTROS_DO_FEED, useTrocarFiltrosDoFeed } from '@/comunicados/consultas'
import { SEM_FILTROS_DE_DOCUMENTOS, useTrocarFiltrosDeDocumentos } from '@/documentos/consultas'
import { SEM_FILTROS_EVENTOS, useTrocarFiltrosEventos } from '@/eventos/consultas'
import { useTrocarAlvoDosEstornos } from '@/financeiro/consultasDeSaidas'

const nada = () => undefined

it.each([
  ['Feed', ['comunicacao', 'feed'], () => {
    const trocar = useTrocarFiltrosDoFeed(SEM_FILTROS_DO_FEED, nada)
    return () => trocar(SEM_FILTROS_DO_FEED)
  }],
  ['Documentos', ['comunicacao', 'documentos', 'lista'], () => {
    const trocar = useTrocarFiltrosDeDocumentos(SEM_FILTROS_DE_DOCUMENTOS, nada)
    return () => trocar(SEM_FILTROS_DE_DOCUMENTOS)
  }],
  ['Eventos', ['eventos', 'lista'], () => {
    const trocar = useTrocarFiltrosEventos(SEM_FILTROS_EVENTOS, nada)
    return () => trocar(SEM_FILTROS_EVENTOS)
  }],
  ['Estornos', ['financeiro', 'estornos'], () => {
    const trocar = useTrocarAlvoDosEstornos(null, nada)
    return () => trocar('SAIDA')
  }],
])('%s: a troca de filtro numa aba mantém a consulta à vista na outra', async (_nome, prefixo, usar) => {
  const cliente = new QueryClient()
  const naOutraAba = [...prefixo, 'na outra aba']
  const jaFechada = [...prefixo, 'já fechada']
  const pagina = { pages: [], pageParams: [] }
  cliente.setQueryData(naOutraAba, pagina)
  cliente.setQueryData(jaFechada, pagina)
  const soltar = new InfiniteQueryObserver(cliente, {
    queryKey: naOutraAba,
    queryFn: () => null,
    initialPageParam: null,
    getNextPageParam: () => null,
    staleTime: Infinity,
  }).subscribe(nada)
  const { result } = await renderHook(usar, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
    ),
  })

  result.current()

  expect(cliente.getQueryState(naOutraAba)).toBeDefined()
  expect(cliente.getQueryState(jaFechada)).toBeUndefined()
  soltar()
  cliente.clear()
})
