import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import { AGORA, BIA, COMO_ADMIN, REFERENCIAS_DE_GASTOS, VAZIA, cobranca, saida } from './test/dados'

// A página seguinte que falha é dita junto do botão, que fica no fim da lista, e não só no alto dela.

const FALHA = 'A página falhou.'
const CAIXA = {
  total_entradas_validadas: '0.00',
  total_saidas_liquidadas: '0.00',
  total_comprometido: '0.00',
}
const estorno = (id: string) => ({
  id,
  alvo_tipo: 'SAIDA',
  alvo_id: 's-9',
  valor: '90.00',
  motivo_id: 'm-1',
  motivo_texto: 'Duplicado',
  justificativa: id,
  registrado_por: BIA,
  registrado_em: AGORA,
})
const aviso = (id: string) => ({
  id,
  tipo: 'teste.fato',
  pede_acao: false,
  titulo: `Aviso ${id}`,
  texto: '',
  caminho: '/',
  criada_em: AGORA,
  lida_em: AGORA,
})

const CASOS = [
  {
    nome: 'cobranças',
    caminho: '/cobrancas',
    lista: 'GET /financeiro/cobrancas/?limite=20',
    seguinte: 'GET /financeiro/cobrancas/?antes=x1&limite=20',
    item: (id: string): unknown => cobranca(id),
    texto: 'Mensalidade x2',
    botao: 'Carregar mais',
    outras: {
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/chaves-pix/': [],
      'GET /financeiro/pessoas/?finalidade=devedor': [],
    },
  },
  {
    nome: 'saídas',
    caminho: '/saidas',
    lista: 'GET /financeiro/saidas/?limite=20',
    seguinte: 'GET /financeiro/saidas/?antes=x1&limite=20',
    item: (id: string): unknown => saida(id),
    texto: 'Fretamento x2',
    botao: 'Carregar mais',
    outras: {
      'GET /financeiro/caixa/': CAIXA,
      'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
      'GET /financeiro/estornos/?limite=20': VAZIA,
    },
  },
  {
    nome: 'estornos',
    caminho: '/saidas',
    lista: 'GET /financeiro/estornos/?limite=20',
    seguinte: 'GET /financeiro/estornos/?antes=x1&limite=20',
    item: estorno,
    texto: /Duplicado: x2/,
    botao: 'Carregar mais estornos',
    outras: {
      'GET /financeiro/caixa/': CAIXA,
      'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
      'GET /financeiro/saidas/?limite=20': VAZIA,
    },
  },
  {
    nome: 'notificações',
    caminho: '/',
    lista: 'GET /notificacoes/?limite=20',
    seguinte: 'GET /notificacoes/?limite=20&antes=x1',
    item: aviso,
    texto: 'Aviso x2',
    botao: 'Carregar mais',
    antes: 'Notificações',
    outras: {},
  },
]

afterEach(() => vi.unstubAllGlobals())

describe('falha do "Carregar mais"', () => {
  it.each(CASOS)('em $nome, aparece junto do botão e sai na tentativa seguinte', async (caso) => {
    let falhar = true
    simularApi({
      ...COMO_ADMIN,
      ...caso.outras,
      [caso.lista]: { itens: [caso.item('x1')], tem_mais: true },
      [caso.seguinte]: () =>
        falhar ? erro(500, 'FALHA_DE_TESTE', FALHA) : { itens: [caso.item('x2')], tem_mais: true },
    })
    abrir(caso.caminho)
    if (caso.antes) await userEvent.click(await screen.findByRole('button', { name: caso.antes }))
    const botao = await screen.findByRole('button', { name: caso.botao })
    await userEvent.click(botao)

    expect(await within(botao.parentElement!).findByRole('alert')).toHaveTextContent(FALHA)
    expect(screen.getAllByText(FALHA)).toHaveLength(1)

    falhar = false
    await userEvent.click(botao)
    expect(await screen.findByText(caso.texto)).toBeInTheDocument()
    expect(screen.queryByText(FALHA)).not.toBeInTheDocument()
  })
})
