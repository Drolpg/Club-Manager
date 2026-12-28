import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { ADMIN, SEM_GOOGLE, erro, simularApi } from './test/api'

const NOVO = '/api/v1/marca/ativos/novo/'
const ANTIGO = '/api/v1/marca/ativos/antigo/'

function enviado(tipo: string) {
  return [
    201,
    { id: 'novo', tipo, mime: 'image/png', largura: 64, altura: 64, tamanho: 7, url: NOVO },
  ] as [number, unknown]
}

async function abrir(rotas: Parameters<typeof simularApi>[0] = {}) {
  simularApi({
    'GET /acesso/sessao/': { usuario: ADMIN },
    'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
    ...SEM_GOOGLE,
    'GET /marca/': MARCA_PADRAO_NEUTRA,
    'GET /marca/historico/?limite=20': { itens: [], tem_mais: false },
    ...rotas,
  })
  render(
    <MemoryRouter initialEntries={['/admin/marca']}>
      <App />
    </MemoryRouter>,
  )
  await screen.findByLabelText('Enviar Escudo')
  return userEvent.setup()
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem('cm_tema')
})

describe('a imagem recém-enviada na tela da marca', () => {
  const arquivo = new File(['escolhida'], 'nova.png', { type: 'image/png' })
  const DO_ARQUIVO = `data:image/png;base64,${btoa('escolhida')}`

  async function enviar(user: ReturnType<typeof userEvent.setup>, rotulo: string) {
    await user.upload(screen.getByLabelText(`Enviar ${rotulo}`), arquivo)
    await screen.findByText(new RegExp(`^${rotulo} enviado`))
  }

  const doQuadro = (rotulo: string) =>
    screen.getByLabelText(`Enviar ${rotulo}`).parentElement?.querySelector('img')?.getAttribute('src')
  const daPrevia = () => document.querySelector('[data-tema-previa] img')?.getAttribute('src')

  it('aparece do próprio arquivo, sem pedir à API o que ainda não está em uso', async () => {
    const user = await abrir({ 'POST /marca/ativos/': enviado('ESCUDO') })

    await enviar(user, 'Escudo')

    expect(doQuadro('Escudo')).toBe(DO_ARQUIVO)
    expect(daPrevia()).toBe(DO_ARQUIVO)
    expect(document.querySelector(`[src="${NOVO}"]`)).toBeNull()
  })

  it('vale também para os ícones dos módulos', async () => {
    const user = await abrir({ 'POST /marca/ativos/': enviado('ICONE_EVENTOS') })

    await enviar(user, 'Ícone Eventos')

    expect(doQuadro('Ícone Eventos')).toBe(DO_ARQUIVO)
    expect(document.querySelector(`[src="${NOVO}"]`)).toBeNull()
  })

  it('depois de salvar, passa a vir da API, e o navegador a busca pela primeira vez', async () => {
    const user = await abrir({
      'POST /marca/ativos/': enviado('ESCUDO'),
      'PUT /marca/': { ...MARCA_PADRAO_NEUTRA, escudo_url: NOVO },
    })
    await enviar(user, 'Escudo')
    expect(doQuadro('Escudo')).toBe(DO_ARQUIVO)

    await user.click(screen.getByRole('button', { name: 'Salvar identidade' }))

    await waitFor(() => expect(doQuadro('Escudo')).toBe(NOVO))
    expect(daPrevia()).toBe(NOVO)
  })

  it('se salvar falhar, a escolhida continua na tela', async () => {
    const user = await abrir({
      'GET /marca/': { ...MARCA_PADRAO_NEUTRA, escudo_url: ANTIGO },
      'POST /marca/ativos/': enviado('ESCUDO'),
      'PUT /marca/': erro(503, 'INDISPONIVEL'),
    })
    await enviar(user, 'Escudo')
    expect(doQuadro('Escudo')).toBe(DO_ARQUIVO)

    await user.click(screen.getByRole('button', { name: 'Salvar identidade' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(doQuadro('Escudo')).toBe(DO_ARQUIVO)
  })

  it('recusada pela API, não toma o lugar da que está em uso', async () => {
    const user = await abrir({
      'GET /marca/': { ...MARCA_PADRAO_NEUTRA, escudo_url: ANTIGO },
      'POST /marca/ativos/': erro(400, 'VALIDATION_ERROR', 'Inválida.', { arquivo: ['Imagem corrompida.'] }),
    })

    await user.upload(screen.getByLabelText('Enviar Escudo'), arquivo)

    expect(await screen.findByRole('alert')).toHaveTextContent('Imagem corrompida.')
    expect(doQuadro('Escudo')).toBe(ANTIGO)
    expect(daPrevia()).toBe(ANTIGO)
  })
})

describe('a letra dos exemplos na pré-visualização', () => {
  const ESCURA = 'rgb(15, 23, 42)'
  const CLARA = 'rgb(255, 255, 255)'

  const exemplo = (texto: string) =>
    within(document.querySelector<HTMLElement>('[data-tema-previa]')!).getByText(texto).closest<HTMLElement>(
      '[style]',
    )!.style
  const digitar = (campo: string, cor: string) =>
    fireEvent.change(screen.getByLabelText(`Código hexadecimal da ${campo}`), { target: { value: cor } })
  const verTema = (name: string) => {
    const temas = screen.getByRole('group', { name: 'Pré-visualização de tema' })
    fireEvent.click(within(temas).getByRole('button', { name }))
  }

  it.each([
    ['Cor primária', 'Ação principal'],
    ['Cor secundária', 'Secundária'],
    ['Cor acento', 'Acento'],
  ])('com a %s clara, é escura', async (campo, texto) => {
    await abrir()
    expect(exemplo(texto).color).toBe(CLARA)

    digitar(campo, '#FFFF00')

    expect(exemplo(texto).background).toBe('rgb(255, 255, 0)')
    expect(exemplo(texto).color).toBe(ESCURA)
  })

  it('com a cor clara já salva, também é escura', async () => {
    // A API guarda o amarelo e escurece o do tema, que leva letra branca; o exemplo mostra o amarelo.
    const claro = {
      ...MARCA_PADRAO_NEUTRA.temas.claro,
      '--marca-primaria': '#7A7A00',
      '--texto-sobre-primaria': '#FFFFFF',
    }
    await abrir({
      'GET /marca/': {
        ...MARCA_PADRAO_NEUTRA,
        cor_primaria: '#FFFF00',
        temas: { ...MARCA_PADRAO_NEUTRA.temas, claro },
      },
    })

    expect(exemplo('Ação principal').color).toBe(ESCURA)
  })

  it('no tema escuro, a cor escura fica com letra clara', async () => {
    await abrir()

    verTema('Escuro')

    expect(exemplo('Ação principal').background).toBe('rgb(29, 78, 216)')
    expect(exemplo('Ação principal').color).toBe(CLARA)
  })

  it('com a cor pela metade, segue a cor do tema, que é a que aparece', async () => {
    await abrir()
    verTema('Escuro')

    digitar('Cor primária', '#FFF')

    expect(exemplo('Ação principal').background).toBe('rgb(84, 123, 232)')
    expect(exemplo('Ação principal').color).toBe(ESCURA)
  })
})
