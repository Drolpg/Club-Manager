import { act, renderHook, waitFor } from '@testing-library/react-native'

import { useApi } from '@/api/ProvedorDaApi'
import { apiFalsa } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { MARCA_DO_CLUBE, marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { MARCA_NEUTRA } from './marcaNeutra'
import { useMarca } from './ProvedorDeMarca'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(limparArmazenamento)

async function montar(api: ReturnType<typeof apiFalsa>) {
  const { Provedores, cliente } = criarProvedores(api)
  const tela = await renderHook(() => ({ marca: useMarca(), api: useApi() }), { wrapper: Provedores })
  return { ...tela, cliente }
}

describe('marca e tema', () => {
  it('aplica a marca da API: tema padrão do clube, nome e escudo no endereço da API, sem token', async () => {
    const api = apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() })
    const { result } = await montar(api)
    result.current.api.definirToken('cma_guardado')
    await waitFor(() => expect(result.current.marca.nomeDoClube).toBe('Esporte Clube Exemplo'))
    expect(result.current.marca.nomeDoTema).toBe('claro')
    expect(result.current.marca.tema.fundo).toBe('#F0FDF4')
    expect(result.current.marca.tema.marcaPrimaria).toBe('#0A7D32')
    expect(result.current.marca.escudoUrl).toBe(`http://localhost:8000${MARCA_DO_CLUBE.escudo_url}`)
    expect(api.pedidos.every((pedido) => pedido.autorizacao === null)).toBe(true)
  })

  it('sem marca (rede ou erro), usa a neutra embutida e aplica a do clube quando ela chega', async () => {
    const api = apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() })
    api.desligarRede()
    const { result, cliente } = await montar(api)
    await waitFor(() => expect(api.pedidos).toHaveLength(1))
    expect(result.current.marca.nomeDoClube).toBe('Club Manager')
    expect(result.current.marca.tema.fundo).toBe(MARCA_NEUTRA.temas.claro['--fundo'])
    expect(result.current.marca.escudoUrl).toBeNull()
    api.ligarRede()
    await act(async () => {
      await cliente.refetchQueries({ queryKey: ['marca'] })
    })
    await waitFor(() => expect(result.current.marca.nomeDoClube).toBe('Esporte Clube Exemplo'))
  })

  it('escudo com URL absoluta ou de outro esquema é recusado e vale o escudo padrão', async () => {
    const recusadas = ['https://outro.exemplo.org/escudo.png', '//outro.exemplo.org/x.png', 'javascript:x']
    for (const escudo_url of recusadas) {
      const { result } = await montar(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube({ escudo_url }) }))
      await waitFor(() => expect(result.current.marca.nomeDoClube).toBe('Esporte Clube Exemplo'))
      expect(result.current.marca.escudoUrl).toBeNull()
    }
  })

  it('trocar o tema vale na hora, fica no armazenamento seguro e não fala com a API', async () => {
    const api = apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() })
    const { result } = await montar(api)
    await waitFor(() => expect(result.current.marca.nomeDoClube).toBe('Esporte Clube Exemplo'))
    await act(async () => result.current.marca.escolherTema('escuro'))
    expect(result.current.marca.nomeDoTema).toBe('escuro')
    expect(result.current.marca.tema.fundo).toBe('#022C22')
    expect(guardado.get('cm.tema')).toBe('escuro')
    expect(api.pedidos).toHaveLength(1)
  })

  it('a escolha guardada volta na abertura; sem escolha, vale o padrão do clube', async () => {
    guardado.set('cm.tema', 'escuro')
    const marcaNeutraPorPadrao = { 'GET /api/v1/marca/': marcaDoClube({ tema_padrao: 'neutro' }) }
    const { result } = await montar(apiFalsa(marcaNeutraPorPadrao))
    await waitFor(() => expect(result.current.marca.nomeDoClube).toBe('Esporte Clube Exemplo'))
    await waitFor(() => expect(result.current.marca.nomeDoTema).toBe('escuro'))
    expect(result.current.marca.temaPadrao).toBe('neutro')
    limparArmazenamento()
    const outra = await montar(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube({ tema_padrao: 'neutro' }) }))
    await waitFor(() => expect(outra.result.current.marca.nomeDoTema).toBe('neutro'))
  })
})
