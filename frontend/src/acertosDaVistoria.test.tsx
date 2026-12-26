import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dataEHora, reais } from './formatos'
import { abrir } from './test/abrir'
import { DIRETOR, erro, simularApi } from './test/api'
import {
  AGORA,
  BIA,
  COMO_ADMIN,
  MENSALIDADE,
  REFERENCIAS_DE_GASTOS,
  VAZIA,
  avisoPara,
  cobranca,
  detalheDaCobranca,
  detalheDaSaida,
  evento,
  recorrencia,
  saida,
} from './test/dados'
import { confirmarNoDialogo } from './test/confirmar'
import { abrirComEndereco } from './test/navegar'
import { segurar } from './test/segurar'

const COM_CARGO = {
  ...COMO_ADMIN,
  'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
  'GET /permissoes/minhas/': { cargo: null, setores: [], permissoes: [] },
}
const CAIXA = {
  total_entradas_validadas: '0.00',
  total_saidas_liquidadas: '0.00',
  total_comprometido: '0.00',
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('filtro de categoria em Lançamentos', () => {
  it('quem não é admin recebe as categorias ativas', async () => {
    const chamadas = simularApi({
      ...COM_CARGO,
      'GET /financeiro/categorias/': [MENSALIDADE],
      'GET /financeiro/categorias/?todas=1': erro(403, 'PERMISSION_DENIED'),
      'GET /financeiro/lancamentos/': VAZIA,
    })
    abrir('/lancamentos')
    expect(await screen.findByRole('option', { name: 'Mensalidade' })).toBeInTheDocument()
    expect(chamadas.some((c) => c.caminho.includes('todas='))).toBe(false)
  })
})

describe('dinheiro negativo', () => {
  it.each([
    ['-1128.25', '-R$ 1.128,25'],
    ['-35.00', '-R$ 35,00'],
    ['1128.25', 'R$ 1.128,25'],
    ['0.00', 'R$ 0,00'],
  ])('%s vira %s', (valor, texto) => expect(reais(valor)).toBe(texto))
})

describe('histórico, do mais novo para o mais antigo', () => {
  const registro = (acao: string, criado_em: string) => ({
    acao,
    ator: BIA,
    justificativa: '',
    dados: {},
    criado_em,
  })

  it('na cobrança', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/cobrancas/x1/': detalheDaCobranca('x1'),
      'GET /financeiro/cobrancas/x1/historico/': [
        registro('COBRANCA_CRIADA', '2026-11-14T10:00:00-03:00'),
        registro('COBRANCA_CANCELADA', '2026-11-15T10:00:00-03:00'),
      ],
    })
    abrir('/cobrancas/x1')
    const itens = within(await screen.findByRole('region', { name: 'Histórico' })).getAllByRole('listitem')
    expect(itens[0]).toHaveTextContent('Cobrança cancelada')
    expect(itens[1]).toHaveTextContent('Cobrança criada')
  })

  it('na saída', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/saidas/s1/': detalheDaSaida('s1'),
      'GET /financeiro/saidas/s1/historico/': [
        registro('SAIDA_ABERTA', '2026-11-14T10:00:00-03:00'),
        registro('RECURSO_ENVIADO', '2026-11-15T10:00:00-03:00'),
      ],
    })
    abrir('/saidas/s1')
    const itens = within(await screen.findByRole('region', { name: 'Histórico' })).getAllByRole('listitem')
    expect(itens[0]).toHaveTextContent('Recurso enviado')
  })

  it('na entrada', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/entradas/e1/': {
        id: 'e1',
        tipo: 'SEM_DEVEDOR',
        categoria_nome: 'Patrocínio',
        saida_id: null,
        valor: '750.00',
        data: '2026-11-14',
        origem: 'Patrocinador',
        evidencia_texto: 'TED',
        comprovante_disponivel: false,
        registrada_por: BIA,
        registrada_em: AGORA,
        situacao: 'VALIDADA',
        decidido_por: null,
        decidido_em: null,
        estorno: null,
        acoes: [],
      },
      'GET /financeiro/entradas/e1/historico/': [
        registro('ENTRADA_REGISTRADA', '2026-11-14T10:00:00-03:00'),
        registro('ENTRADA_VALIDADA', '2026-11-15T10:00:00-03:00'),
      ],
    })
    abrir('/entradas/e1')
    const itens = within(await screen.findByRole('region', { name: 'Histórico' })).getAllByRole('listitem')
    expect(itens[0]).toHaveTextContent('Entrada validada')
    expect(itens[1]).toHaveTextContent('Entrada registrada')
  })
})

describe('posição ao voltar', () => {
  function rolagem() {
    const rolar = vi.fn()
    vi.stubGlobal('scrollTo', rolar)
    return rolar
  }

  async function irEVoltar(link: string, titulo: string) {
    vi.stubGlobal('scrollY', 640)
    fireEvent.scroll(window)
    await userEvent.click(await screen.findByRole('link', { name: link }))
    await screen.findByRole('heading', { level: 1, name: titulo })
    vi.stubGlobal('scrollY', 0)
  }

  it('Usuários volta ao mesmo ponto', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /acesso/usuarios/': [DIRETOR],
      'GET /permissoes/usuarios/u-1/': { cargo: null, setores: [], permissoes: [] },
      'GET /permissoes/cargos/': [],
      'GET /permissoes/setores/': [],
      'GET /permissoes/concessoes/': [],
      'GET /acesso/usuarios/u-1/historico/': [],
    })
    const rolar = rolagem()
    abrirComEndereco('/admin/usuarios')
    await screen.findByRole('link', { name: 'Bia Diretora' })
    await irEVoltar('Bia Diretora', 'Bia Diretora')
    await userEvent.click(screen.getByRole('link', { name: 'Voltar' }))
    await waitFor(() => expect(rolar).toHaveBeenCalledWith(0, 640))
  })

  it('Saídas só rola depois de os cartões do caixa ocuparem o lugar deles', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/caixa/': CAIXA,
      'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
      'GET /financeiro/estornos/?limite=20': VAZIA,
      'GET /financeiro/saidas/?limite=20': { itens: [saida('s1')], tem_mais: false },
      'GET /financeiro/saidas/s1/': detalheDaSaida('s1'),
      'GET /financeiro/saidas/s1/historico/': [],
    })
    const rolar = rolagem()
    abrirComEndereco('/saidas')
    await screen.findByRole('region', { name: 'Visão do caixa' })
    await irEVoltar('Fretamento s1', 'Fretamento s1')
    const caixa = segurar('GET /financeiro/caixa/')
    await userEvent.click(screen.getByRole('link', { name: 'Voltar' }))
    await screen.findByRole('link', { name: 'Fretamento s1' })
    await act(async () => {})
    expect(rolar).not.toHaveBeenCalledWith(0, 640)
    caixa.soltar()
    await waitFor(() => expect(rolar).toHaveBeenCalledWith(0, 640))
  })
})

const DAS_RECORRENCIAS = {
  ...COMO_ADMIN,
  'GET /financeiro/pessoas/?finalidade=devedor': [BIA],
  'GET /financeiro/pessoas/?finalidade=suspensao': [BIA],
  'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
  'GET /financeiro/recorrencias/': [recorrencia()],
  'GET /financeiro/suspensoes/': [],
}

describe('recorrências e suspensões', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-25T12:00:00-03:00'))
  })

  it('a suspensão que ainda não começou não aparece como vigente', async () => {
    const suspensao = (id: string, inicio: string) => ({
      id,
      diretor: BIA,
      recorrencia_id: null,
      inicio,
      fim: null,
      justificativa: `Motivo ${id}`,
      situacao: 'VIGENTE',
      criada_em: AGORA,
      encerrada_em: null,
    })
    simularApi({
      ...DAS_RECORRENCIAS,
      'GET /financeiro/suspensoes/': [suspensao('a', '2027-01-01'), suspensao('b', '2026-12-25')],
    })
    abrir('/recorrencias')
    expect(await screen.findByText(/Motivo a/)).toHaveTextContent('(Ainda não começou)')
    expect(screen.getByText(/Motivo b/)).toHaveTextContent('(Vigente)')
    // Dá para encerrar as duas.
    expect(screen.getAllByRole('button', { name: 'Encerrar' })).toHaveLength(2)
  })

  it('desativar a recorrência pede confirmação', async () => {
    const rota = 'POST /financeiro/recorrencias/rec-1/desativar/'
    const chamadas = simularApi({ ...DAS_RECORRENCIAS, [rota]: recorrencia({ ativa: false }) })
    const enviadas = () => chamadas.filter((c) => c.metodo === 'POST')
    abrir('/recorrencias')
    await userEvent.click(await screen.findByRole('button', { name: 'Desativar' }))
    const dialogo = within(await screen.findByRole('dialog', { name: 'Desativar' }))
    expect(dialogo.getByText(/Mensalidade padrão.*deixa de gerar cobranças/)).toBeInTheDocument()
    expect(enviadas()).toHaveLength(0)
    await userEvent.click(dialogo.getByRole('button', { name: 'Desativar' }))
    await waitFor(() => expect(enviadas()).toHaveLength(1))
  })

  it('criar a recorrência diz que deu certo', async () => {
    simularApi({ ...DAS_RECORRENCIAS, 'POST /financeiro/recorrencias/': [201, recorrencia()] })
    abrir('/recorrencias')
    const formulario = within(await screen.findByRole('form', { name: 'Nova recorrência' }))
    await formulario.findByRole('option', { name: 'Bia Diretora' })
    await userEvent.selectOptions(formulario.getByLabelText('Devedor'), 'u-1')
    await userEvent.click(formulario.getByRole('button', { name: 'Criar recorrência' }))
    expect(await formulario.findByText('Recorrência criada.')).toHaveAttribute('role', 'status')
  })
})

describe('validar a devolução a partir da saída', () => {
  const DEVOLUCAO = {
    id: 'dev-1',
    valor: '10.00',
    data: '2026-11-20',
    situacao: 'EM_VALIDACAO',
    comprovante_disponivel: false,
  }

  it.each([
    [['validar', 'rejeitar'], 1],
    [[], 0],
  ])('com as ações %j da entrada, o link aparece %i vez', async (acoes, vezes) => {
    const chamadas = simularApi({
      ...COM_CARGO,
      'GET /financeiro/saidas/s1/': detalheDaSaida('s1', { devolucoes: [DEVOLUCAO] }),
      'GET /financeiro/saidas/s1/historico/': [],
      'GET /financeiro/entradas/dev-1/': { id: 'dev-1', acoes },
    })
    abrir('/saidas/s1')
    await screen.findByRole('region', { name: 'Devoluções vinculadas' })
    await waitFor(() => expect(chamadas.some((c) => c.caminho === '/financeiro/entradas/dev-1/')).toBe(true))
    await act(async () => {})
    expect(screen.queryAllByRole('link', { name: 'Validar nas entradas' })).toHaveLength(vezes)
  })
})

describe('confirmação de que deu certo', () => {
  const DAS_COBRANCAS = {
    ...COMO_ADMIN,
    'GET /financeiro/cobrancas/?limite=20': VAZIA,
    'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
    'GET /financeiro/chaves-pix/': [],
    'GET /financeiro/pessoas/?finalidade=devedor': [BIA],
    'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
  }

  it('na cobrança avulsa', async () => {
    simularApi({ ...DAS_COBRANCAS, 'POST /financeiro/cobrancas/': [201, cobranca('x1')] })
    abrir('/cobrancas')
    const formulario = within(await screen.findByRole('form', { name: 'Nova cobrança avulsa' }))
    await formulario.findByRole('option', { name: 'Bia Diretora' })
    await userEvent.selectOptions(formulario.getByLabelText('Devedor'), 'u-1')
    await userEvent.click(formulario.getByRole('button', { name: 'Criar cobrança' }))
    expect(await formulario.findByText('Cobrança criada.')).toHaveAttribute(
      'role',
      'status',
    )
  })

  it('na classificação de um usuário', async () => {
    const semCargo = { cargo: null, setores: [], permissoes: [] }
    simularApi({
      ...COMO_ADMIN,
      'GET /acesso/usuarios/': [DIRETOR],
      'GET /permissoes/usuarios/u-1/': semCargo,
      'GET /permissoes/cargos/': [],
      'GET /permissoes/setores/': [],
      'GET /permissoes/concessoes/': [],
      'GET /acesso/usuarios/u-1/historico/': [],
      'PUT /permissoes/usuarios/u-1/classificacao/': semCargo,
    })
    abrir('/admin/usuarios/u-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Salvar classificação' }))
    await confirmarNoDialogo(userEvent, 'Salvar classificação')
    expect(await screen.findByText('Classificação salva.')).toHaveAttribute('role', 'status')
  })

  it('na cobrança em lote', async () => {
    simularApi({ ...DAS_COBRANCAS, 'POST /financeiro/cobrancas/lote/': [201, [cobranca('x1')]] })
    abrir('/cobrancas')
    const formulario = within(await screen.findByRole('form', { name: 'Cobrança em lote' }))
    await userEvent.click(formulario.getByLabelText('Todos os diretores ativos com cargo'))
    await userEvent.click(formulario.getByRole('button', { name: 'Criar em lote' }))
    await confirmarNoDialogo(userEvent, 'Criar em lote')
    expect(await formulario.findByText('Cobranças criadas: 1.')).toBeInTheDocument()
  })
})

describe('saída com sobra', () => {
  it.each([
    [{ total_enviado: '500.00', total_gasto: '350.00' }, 'Falta devolver R$ 150,00.'],
    [
      { total_enviado: '500.00', total_gasto: '350.00', total_devolvido_pendente: '50.00' },
      'Falta devolver R$ 100,00.',
    ],
  ])('diz quanto falta devolver', async (valores, texto) => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/saidas/s1/': detalheDaSaida('s1', { situacao: 'EM_CONFERENCIA', ...valores }),
      'GET /financeiro/saidas/s1/historico/': [],
    })
    abrir('/saidas/s1')
    expect(await screen.findByText(texto)).toBeInTheDocument()
  })

  it.each([
    ['gasto igual ao enviado', { situacao: 'EM_CONFERENCIA', total_gasto: '500.00' }],
    ['devolvida', { situacao: 'EM_CONFERENCIA', total_gasto: '350.00', total_devolvido_validado: '150.00' }],
    ['liquidada', { situacao: 'LIQUIDADA', total_gasto: '350.00' }],
    ['sem prestação', { situacao: 'RECURSO_ENVIADO', total_gasto: null }],
  ])('%s: não diz nada', async (_caso, valores) => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/saidas/s1/': detalheDaSaida('s1', { total_enviado: '500.00', ...valores }),
      'GET /financeiro/saidas/s1/historico/': [],
    })
    abrir('/saidas/s1')
    await screen.findByRole('region', { name: 'Histórico' })
    expect(screen.queryByText(/Falta devolver/)).not.toBeInTheDocument()
  })
})

describe('convite', () => {
  it('o link novo tem botão de copiar', async () => {
    const convite = {
      id: 'c-1',
      situacao: 'ATIVO',
      gerado_por: BIA,
      gerado_em: AGORA,
      expira_em: AGORA,
      usado_em: null,
      revogado_em: null,
    }
    simularApi({
      ...COMO_ADMIN,
      'GET /acesso/convites/': [],
      'POST /acesso/convites/': [201, { ...convite, link: 'https://clube.example/convite/abc' }],
    })
    const user = userEvent.setup()
    const copiar = vi.spyOn(navigator.clipboard, 'writeText')
    abrir('/admin/convites')
    await user.click(await screen.findByRole('button', { name: 'Gerar convite' }))
    await user.click(await screen.findByRole('button', { name: 'Copiar link' }))
    expect(copiar).toHaveBeenCalledWith('https://clube.example/convite/abc')
    expect(await screen.findByText('Link copiado.')).toBeInTheDocument()
  })
})

describe('notificações', () => {
  it('cada aviso diz quando chegou', async () => {
    simularApi({ ...COMO_ADMIN, ...avisoPara('/perfil') })
    abrir('/perfil')
    await userEvent.click(await screen.findByRole('button', { name: 'Notificações' }))
    const item = await screen.findByRole('button', { name: /Aviso do sino/ })
    expect(item).toHaveTextContent(dataEHora.format(new Date(AGORA)))
  })
})

describe('reenvio do gasto', () => {
  it('o valor vem com vírgula e volta à API como ela espera', async () => {
    const detalhe = {
      id: 's-1',
      tipo: 'financeiro.gasto',
      tipo_nome: 'Gasto',
      tem_valor: true,
      situacao: 'CONTESTADA',
      solicitante: BIA,
      aprovador_indicado: null,
      numero_da_versao_atual: 1,
      criada_em: AGORA,
      atualizada_em: AGORA,
      acoes: ['reenviar'],
      versoes: [
        {
          numero: 1,
          conteudo: {
            descricao: 'Viagem',
            categoria_id: 'cat-s1',
            categoria_nome: 'Transporte',
            setor_id: 'set-1',
            setor_nome: 'Logística',
            itens: [{ descricao: 'Van', valor: '300.00' }],
            cotacao_id: null,
            cotacao_nome: '',
            saida_origem_id: null,
            evento_id: null,
          },
          valor: '300.00',
          resumo: 'Viagem',
          autor: BIA,
          justificativa: '',
          criada_em: AGORA,
          decisao: null,
        },
      ],
    }
    const chamadas = simularApi({
      ...COMO_ADMIN,
      'GET /aprovacoes/solicitacoes/s-1/': detalhe,
      'GET /aprovacoes/solicitacoes/s-1/historico/': [],
      'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
      'POST /aprovacoes/solicitacoes/s-1/reenviar/': detalhe,
    })
    abrir('/solicitacoes/s-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Reenviar' }))
    expect(screen.getByLabelText('Valor do item 1 (R$)')).toHaveValue('300,00')
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() =>
      expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toMatchObject({
        conteudo: { itens: [{ descricao: 'Van', valor: '300.00' }] },
      }),
    )
  })
})

describe('comunicado', () => {
  const COMUNICADO = {
    id: 'co-1',
    titulo: 'Regulamento',
    texto: 'Leia em https://clube.example/regras?a=1. Não use javascript:alert(1) nem <b>isto</b>.',
    tipo: 'COMUNICADO',
    situacao: 'PUBLICADO',
    autor: BIA,
    publicado_em: AGORA,
    editado: false,
    fixado: false,
    documentos: [],
    reacoes: { contagem: { CIENTE: 0, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 }, minha: null },
    total_de_comentarios: 0,
    acoes: [],
  }

  it('o endereço no texto vira link, e só ele', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /comunicacao/comunicados/': { fixados: [], itens: [COMUNICADO], tem_mais: false },
    })
    abrir('/feed')
    const link = await screen.findByRole('link', { name: 'https://clube.example/regras?a=1' })
    expect(link).toHaveAttribute('href', 'https://clube.example/regras?a=1')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    const texto = link.closest('.texto-livre')
    expect(texto).toHaveTextContent(COMUNICADO.texto)
    expect(texto?.querySelectorAll('a')).toHaveLength(1)
    expect(texto?.querySelector('b')).toBeNull()
  })

  it('fora do ar, diz que pode ter sido retirado', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /comunicacao/comunicados/co-1/': erro(404, 'NOT_FOUND'),
      'GET /comunicacao/comunicados/co-1/comentarios/': erro(404, 'NOT_FOUND'),
    })
    abrir('/feed/co-1')
    expect(await screen.findByRole('alert')).toHaveTextContent(/pode ter sido retirado do ar/)
  })
})

describe('evento sem código cru', () => {
  it('o orçamento aceita cotação', async () => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      'GET /eventos/ev-1/': evento(),
      'GET /eventos/ev-1/historico/': [],
      'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
      'POST /financeiro/cotacoes/': [201, { id: 'cot-1', nome: 'x.pdf' }],
      'POST /eventos/ev-1/orcamento/': evento({ acoes: [] }),
    })
    abrir('/eventos/ev-1')
    await userEvent.upload(
      await screen.findByLabelText('Cotação (PDF ou imagem, opcional)'),
      new File(['%PDF-1.4'], 'nova.pdf', { type: 'application/pdf' }),
    )
    await userEvent.type(screen.getByLabelText('Descrição do item 1'), 'Som')
    await userEvent.type(screen.getByLabelText('Valor do item 1 (R$)'), '10,00')
    await userEvent.click(screen.getByRole('button', { name: 'Abrir orçamento' }))
    await waitFor(() =>
      expect(chamadas.find((c) => c.caminho === '/eventos/ev-1/orcamento/')?.corpo).toMatchObject({
        cotacao_id: 'cot-1',
      }),
    )
  })
})
