import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import { AGORA, BIA, COMO_ADMIN, MENSALIDADE, evento, recorrencia } from './test/dados'
import { segurar } from './test/segurar'

const FALHA = 'Falha de teste.'
const falhar = () => erro(500, 'FALHA_DE_TESTE', FALHA)

function semCorpoDeArquivo() {
  // O envio leva um arquivo, que o servidor simulado não lê.
  const responder = fetch
  vi.stubGlobal('fetch', (url: string, init: RequestInit = {}) =>
    responder(url, init.body instanceof FormData ? { ...init, body: undefined } : init),
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('de Cargos para Setores', () => {
  it('não mostra os cargos como se fossem setores, nem leva o que foi digitado', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /permissoes/cargos/': [{ id: 'ca-1', nome: 'Tesoureiro', ativo: true }],
      'GET /permissoes/setores/': falhar,
    })
    abrir('/admin/cargos')
    expect(await screen.findByText('Tesoureiro')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Novo cargo'), 'Vice')

    await userEvent.click(screen.getByRole('link', { name: 'Setores' }))

    expect(await screen.findByRole('heading', { name: 'Setores', level: 1 })).toBeInTheDocument()
    expect(await screen.findByText(FALHA)).toBeInTheDocument()
    expect(screen.queryByText('Tesoureiro')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Novo setor')).toHaveValue('')
  })
})

describe('personalização da marca', () => {
  it('sem ler a identidade atual, não oferece salvar a neutra por cima dela', async () => {
    let falha = true
    simularApi({
      ...COMO_ADMIN,
      'GET /marca/': () => (falha ? falhar() : { ...MARCA_PADRAO_NEUTRA, nome_do_clube: 'Clube do Bairro' }),
      'GET /marca/historico/?limite=20': { itens: [], tem_mais: false },
    })
    abrir('/admin/marca')
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(screen.getByText(FALHA)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar identidade' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Restaurar padrão' })).not.toBeInTheDocument()
    falha = false
    await userEvent.click(tentar)
    expect(await screen.findByLabelText('Nome do clube')).toHaveValue('Clube do Bairro')
  })

  it('enquanto a identidade não chega, também não', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /marca/': MARCA_PADRAO_NEUTRA,
      'GET /marca/historico/?limite=20': { itens: [], tem_mais: false },
    })
    const marca = segurar('GET /marca/')
    abrir('/admin/marca')
    await screen.findByRole('heading', { name: 'Personalização da marca' })
    expect(screen.queryByRole('button', { name: 'Salvar identidade' })).not.toBeInTheDocument()
    marca.soltar()
    expect(await screen.findByRole('button', { name: 'Salvar identidade' })).toBeInTheDocument()
  })
})

describe('calendário', () => {
  it('a falha de um mês não fica na tela do mês seguinte', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /eventos/calendario/?mes=2026-11': falhar,
      'GET /eventos/calendario/?mes=2026-12': [],
    })
    abrir('/eventos?mes=2026-11')
    await screen.findByText(FALHA)
    await userEvent.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(await screen.findByText('Nenhum evento neste mês.')).toBeInTheDocument()
    expect(screen.queryByText(FALHA)).not.toBeInTheDocument()
  })
})

describe('nova versão de um documento', () => {
  it('diz que enviou e esvazia o campo do arquivo', async () => {
    const documento = {
      id: 'd-1',
      tipo: 'DOCUMENTO',
      titulo: 'Estatuto',
      descricao: '',
      categoria: { id: 'cat-1', nome: 'Regras' },
      data_da_reuniao: null,
      situacao: 'VIGENTE',
      versao_atual: 1,
      enviado_por: BIA,
      criado_em: AGORA,
      versoes: [],
      comunicados: [],
      acoes: ['nova_versao'],
    }
    simularApi({
      ...COMO_ADMIN,
      'GET /comunicacao/documentos/d-1/': documento,
      'POST /comunicacao/documentos/d-1/versoes/': { ...documento, versao_atual: 2 },
    })
    semCorpoDeArquivo()
    abrir('/documentos/d-1')
    const formulario = within(await screen.findByRole('form', { name: 'Nova versão' }))
    await userEvent.type(formulario.getByLabelText('Motivo'), 'Correção')
    await userEvent.upload(
      formulario.getByLabelText('Arquivo'),
      new File(['x'], 'novo.pdf', { type: 'application/pdf' }),
    )
    await userEvent.click(formulario.getByRole('button', { name: 'Enviar nova versão' }))
    expect(await formulario.findByRole('status')).toHaveTextContent('Nova versão enviada.')
    expect((formulario.getByLabelText('Arquivo') as HTMLInputElement).files).toHaveLength(0)
  })
})

describe('categorias de evento', () => {
  it('a recusa sai quando a ação seguinte dá certo', async () => {
    const categoria = { id: 'cat-1', nome: 'Jogo', ativa: false }
    let recusar = true
    simularApi({
      ...COMO_ADMIN,
      'GET /eventos/categorias/?todas=1': [categoria],
      'POST /eventos/categorias/cat-1/reativar/': () =>
        recusar ? falhar() : { ...categoria, ativa: true },
    })
    abrir('/admin/categorias-de-evento')
    await userEvent.click(await screen.findByRole('button', { name: 'Reativar' }))
    await screen.findByText(FALHA)
    recusar = false
    await userEvent.click(screen.getByRole('button', { name: 'Reativar' }))
    expect(await screen.findByRole('button', { name: 'Desativar' })).toBeInTheDocument()
    expect(screen.queryByText(FALHA)).not.toBeInTheDocument()
  })
})

describe('editar recorrência', () => {
  it('mostra o valor com vírgula e envia o mesmo valor', async () => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
      'GET /financeiro/recorrencias/': [recorrencia()],
      'GET /financeiro/suspensoes/': [],
      'POST /financeiro/recorrencias/rec-1/editar/': recorrencia(),
    })
    abrir('/recorrencias')
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }))
    const formulario = within(screen.getByRole('form', { name: 'Editar recorrência' }))
    expect(formulario.getByLabelText('Valor (R$)')).toHaveValue('100,00')
    await userEvent.click(formulario.getByRole('button', { name: 'Salvar' }))
    await waitFor(() =>
      expect(chamadas.find((c) => c.caminho.endsWith('/editar/'))?.corpo).toMatchObject({ valor: '100.00' }),
    )
  })
})

describe('evento', () => {
  const EVENTO = evento({
    situacao: 'PUBLICADO',
    orcamento: { solicitacao_id: 'sol-2' },
    acoes: ['responder_presenca', 'cancelar'],
  })
  const ROTAS = {
    ...COMO_ADMIN,
    'GET /eventos/ev-1/': EVENTO,
    'GET /eventos/ev-1/historico/': [],
    'GET /aprovacoes/solicitacoes/sol-1/': falhar,
    'GET /aprovacoes/solicitacoes/sol-2/': falhar,
    'GET /financeiro/saidas/?evento_id=ev-1': { itens: [] },
  }

  it('diz o que não carregou, com o caminho para cada solicitação', async () => {
    simularApi({
      ...ROTAS,
      'GET /eventos/ev-1/historico/': falhar,
      'GET /financeiro/saidas/?evento_id=ev-1': falhar,
    })
    abrir('/eventos/ev-1')
    const doEvento = within(await screen.findByRole('region', { name: 'Solicitação do evento' }))
    expect(await doEvento.findByText('Não foi possível carregar a solicitação.')).toBeInTheDocument()
    expect(doEvento.getByRole('link', { name: 'Ver a solicitação' })).toHaveAttribute(
      'href',
      '/solicitacoes/sol-1',
    )
    expect(await screen.findByText('Não foi possível carregar as saídas do orçamento.')).toBeInTheDocument()
    expect(await screen.findByText('Não foi possível carregar o histórico.')).toBeInTheDocument()
  })

  it('a falha da presença aparece junto dos botões e sai na tentativa seguinte', async () => {
    let falha = true
    simularApi({
      ...ROTAS,
      'POST /eventos/ev-1/presenca/': () =>
        falha ? falhar() : { vou: [BIA], nao_vou: [], sem_resposta: [], minha: 'VOU' },
    })
    abrir('/eventos/ev-1')
    const presencas = within(await screen.findByRole('region', { name: 'Presenças' }))
    await userEvent.click(presencas.getByRole('button', { name: 'Vou' }))
    expect(await presencas.findByText(FALHA)).toBeInTheDocument()
    falha = false
    await userEvent.click(presencas.getByRole('button', { name: 'Vou' }))
    expect(await presencas.findByText('Vão: Bia Diretora')).toBeInTheDocument()
    expect(screen.queryByText(FALHA)).not.toBeInTheDocument()
  })

  it('o clique duplo em cancelar envia uma vez só', async () => {
    const chamadas = simularApi({ ...ROTAS, 'POST /eventos/ev-1/cancelar/': { ...EVENTO, acoes: [] } })
    const envio = segurar('POST /eventos/ev-1/cancelar/')
    abrir('/eventos/ev-1')
    const formulario = within(await screen.findByRole('form', { name: 'Cancelar evento' }))
    await userEvent.type(formulario.getByLabelText('Motivo do cancelamento'), 'Chuva')
    await userEvent.dblClick(formulario.getByRole('button', { name: 'Cancelar evento' }))
    envio.soltar()
    await waitFor(() =>
      expect(screen.queryByRole('form', { name: 'Cancelar evento' })).not.toBeInTheDocument(),
    )
    expect(chamadas.filter((c) => c.metodo === 'POST')).toHaveLength(1)
  })
})
