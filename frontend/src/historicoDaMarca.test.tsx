import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import { AGORA, COMO_ADMIN } from './test/dados'
import { segurar } from './test/segurar'

// O histórico da marca vem de 20 em 20, do mais novo para o mais antigo (RF-193).

const PRIMEIRA = 'GET /marca/historico/?limite=20'
const depoisDe = (id: string) => `GET /marca/historico/?limite=20&antes=${id}`

const registro = (id: string) => ({
  id,
  ator_id: null,
  ator: null,
  acao: 'MARCA_ATUALIZADA',
  item_tipo: 'marca.configuracao',
  // O mesmo item, a mesma ação e a mesma hora: só o ID do registro separa um do outro.
  item_id: 'm-1',
  justificativa: `Mudança ${id}`,
  dados: {},
  criado_em: AGORA,
})
const pagina = (ids: string[], tem_mais: boolean) => ({ itens: ids.map(registro), tem_mais })

const rotas = (extras: Record<string, unknown> = {}) => ({
  ...COMO_ADMIN,
  'GET /marca/': MARCA_PADRAO_NEUTRA,
  [PRIMEIRA]: pagina(['r5', 'r4'], true),
  [depoisDe('r4')]: pagina(['r3', 'r2'], true),
  [depoisDe('r2')]: pagina(['r1'], false),
  ...extras,
})

const linhas = () =>
  within(screen.getByRole('table', { name: 'Histórico da marca' }))
    .queryAllByText(/^Mudança/)
    .map((celula) => celula.textContent?.replace('Mudança ', ''))
const carregarMais = () => screen.findByRole('button', { name: 'Carregar mais' })

afterEach(() => vi.unstubAllGlobals())

describe('histórico da marca em páginas', () => {
  it('traz a página seguinte a partir do último registro, até acabar', async () => {
    const avisos = vi.spyOn(console, 'error').mockImplementation(() => {})
    simularApi(rotas())
    const user = userEvent.setup()
    abrir('/admin/marca')

    await user.click(await carregarMais())
    await waitFor(() => expect(linhas()).toEqual(['r5', 'r4', 'r3', 'r2']))
    await user.click(await carregarMais())
    await waitFor(() => expect(linhas()).toEqual(['r5', 'r4', 'r3', 'r2', 'r1']))

    expect(screen.queryByRole('button', { name: 'Carregar mais' })).not.toBeInTheDocument()
    // Nenhuma chave repetida entre as linhas.
    expect(avisos).not.toHaveBeenCalled()
    avisos.mockRestore()
  })

  it('com tudo em uma página, não oferece mais', async () => {
    simularApi(rotas({ [PRIMEIRA]: pagina(['r1'], false) }))
    abrir('/admin/marca')

    expect(await screen.findByText('Mudança r1')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).not.toBeInTheDocument()
  })

  it('o clique duplo traz a página uma vez', async () => {
    const chamadas = simularApi(rotas())
    abrir('/admin/marca')
    const botao = await carregarMais()

    await act(async () => {
      botao.click()
      botao.click()
    })

    await waitFor(() => expect(linhas()).toEqual(['r5', 'r4', 'r3', 'r2']))
    expect(chamadas.filter((c) => `GET ${c.caminho}` === depoisDe('r4'))).toHaveLength(1)
  })

  it('a falha aparece junto do botão, sem tirar o que já veio, e sai na tentativa seguinte', async () => {
    let falhar = true
    simularApi(
      rotas({
        [depoisDe('r4')]: () =>
          falhar ? erro(500, 'FALHA_DE_TESTE', 'A página falhou.') : pagina(['r3'], false),
      }),
    )
    const user = userEvent.setup()
    abrir('/admin/marca')
    const botao = await carregarMais()
    await user.click(botao)

    expect(await within(botao.parentElement!).findByRole('alert')).toHaveTextContent('A página falhou.')
    expect(linhas()).toEqual(['r5', 'r4'])

    falhar = false
    await user.click(botao)
    await waitFor(() => expect(linhas()).toEqual(['r5', 'r4', 'r3']))
    expect(screen.queryByText('A página falhou.')).not.toBeInTheDocument()
  })

  it('salvar recomeça do mais novo, e a página pedida antes disso é descartada', async () => {
    let salvou = false
    simularApi(
      rotas({
        [PRIMEIRA]: () => pagina(salvou ? ['r6', 'r5'] : ['r5', 'r4'], true),
        [depoisDe('r5')]: pagina(['r4', 'r3'], false),
        'PUT /marca/': () => {
          salvou = true
          return MARCA_PADRAO_NEUTRA
        },
      }),
    )
    const antiga = segurar(depoisDe('r4'))
    const user = userEvent.setup()
    abrir('/admin/marca')
    await user.click(await carregarMais())
    await user.type(screen.getByLabelText('Nome do clube'), ' FC')
    await user.click(screen.getByRole('button', { name: 'Salvar identidade' }))
    await waitFor(() => expect(linhas()).toEqual(['r6', 'r5']))

    await act(async () => antiga.soltar())
    await act(async () => undefined)
    expect(linhas()).toEqual(['r6', 'r5'])

    await user.click(await carregarMais())
    await waitFor(() => expect(linhas()).toEqual(['r6', 'r5', 'r4', 'r3']))
  })
})
