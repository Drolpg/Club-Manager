import { ErroDaApi } from '@/api/erros'
import { mensagemDoErro, TEXTOS } from '@/textos'

import {
  textoDaAcaoDaSaida,
  textoDaAcaoNoHistoricoDaSaida,
  textoDaSituacaoDaPrestacao,
  textoDaSituacaoDaSaida,
  textoDaSituacaoDoComplemento,
  textoDoAlvoDoEstorno,
  textoDoEstadoDoLancamento,
  textoDoTipoDoLancamento,
  tomDaSituacaoDaSaida,
  tomDoEstadoDoLancamento,
} from './rotulos'
import { TIPOS_DE_DECISAO_DA_SAIDA } from './tiposDeDecisao'

describe('textos de saídas, estornos e lançamentos (RF-165, RF-168)', () => {
  it.each([
    ['SO_O_SOLICITANTE', 'Só quem solicitou o gasto pode executar esta ação.'],
    ['SOLICITANTE_NAO_LIQUIDA', 'Quem pediu o gasto não pode conferir nem liquidar a própria saída.'],
    ['VALOR_ACIMA_DO_APROVADO', 'O valor informado ultrapassa o valor aprovado.'],
    ['NAO_ESTA_EM_CONFERENCIA', 'A saída precisa estar em conferência para esta ação.'],
    ['DEVOLUCAO_ACIMA_DO_ENVIADO', 'A devolução não pode ultrapassar o total enviado.'],
    ['DEVOLUCAO_PENDENTE', 'Aguarde a validação da devolução pendente antes de liquidar.'],
    ['DIFERENCA_NAO_ACERTADA', 'Informe justificativa ou resolva a diferença antes de liquidar.'],
  ])('traduz o código %s com o mesmo texto do site', (codigo, esperado) => {
    expect(mensagemDoErro(new ErroDaApi(422, codigo, 'mensagem crua'))).toBe(esperado)
  })

  it.each(['NAO_AGUARDA_ENVIO', 'NAO_AGUARDA_PRESTACAO', 'NAO_ACEITA_DEVOLUCAO'])(
    'mostra a mensagem da API para %s, que o site também não traduz',
    (codigo) => {
      expect(mensagemDoErro(new ErroDaApi(422, codigo, 'Mensagem vinda da API.'))).toBe(
        'Mensagem vinda da API.',
      )
    },
  )

  it('expõe as opções da aba e as mensagens próprias do app', () => {
    expect(TEXTOS.opcaoSaidas).toBe('Saídas')
    expect(TEXTOS.opcaoLancamentos).toBe('Lançamentos')
    expect(TEXTOS.saidaAtualizada).toBe('Pronto: a saída foi atualizada.')
    expect(TEXTOS.devolucaoRegistrada).toBe('Devolução registrada.')
    expect(TEXTOS.complementoNoSite).toBe('Para pedir o complemento, use o site.')
  })

  it('expõe os textos da lista e do detalhe da saída', () => {
    expect(TEXTOS.estornosRegistrados).toBe('Estornos registrados')
    expect(Object.values(TEXTOS.filasDaSaida)).toEqual([
      'Todas',
      'Aguardando envio',
      'Prestações pendentes',
      'Em atraso',
    ])
    expect(TEXTOS.aprovadoValor('R$ 10,00')).toBe('Aprovado: R$ 10,00')
    expect(TEXTOS.enviadoValor('R$ 10,00')).toBe('Enviado: R$ 10,00')
    expect(TEXTOS.categoriaESetor('Transporte', 'Futebol')).toBe('Transporte (Futebol)')
    expect(TEXTOS.nenhumaSaida).toBe('Nenhuma saída encontrada.')
    expect(TEXTOS.abrirComprovanteDoEnvio('ted.pdf')).toBe('Abrir comprovante do envio (ted.pdf)')
    expect(TEXTOS.abrirComprovanteDaPrestacao('nf.pdf')).toBe('Abrir comprovante da prestação (nf.pdf)')
    expect(TEXTOS.prestacaoDevolvida('Valor errado')).toBe('Devolvida: Valor errado')
    expect(TEXTOS.nenhumEnvio).toBe('Nenhum envio registrado.')
    expect(TEXTOS.nenhumaPrestacao).toBe('Nenhuma prestação registrada.')
    expect(TEXTOS.complementoAprovado('R$ 30,00')).toBe('Complemento aprovado: R$ 30,00')
    expect(TEXTOS.campoJustificativaDaLiquidacao).toBe(
      'Justificativa (obrigatória se o gasto passou do enviado e não haverá reembolso)',
    )
    expect(TEXTOS.abrirASaida).toBe('Abrir a saída')
  })

  it.each([
    ['AGUARDANDO_ENVIO', 'Aguardando envio', 'marca'],
    ['RECURSO_ENVIADO', 'Recurso enviado', 'aviso'],
    ['EM_CONFERENCIA', 'Em conferência', 'aviso'],
    ['LIQUIDADA', 'Liquidada', 'ok'],
    ['CANCELADA', 'Cancelada', 'neutro'],
    ['ESTORNADA', 'Estornada', 'erro'],
  ])('dá texto e tom à situação %s', (situacao, texto, tom) => {
    expect(textoDaSituacaoDaSaida(situacao)).toBe(texto)
    expect(tomDaSituacaoDaSaida(situacao)).toBe(tom)
  })

  it('dá texto às ações, às prestações e aos complementos', () => {
    const codigos = ['enviar_recurso', 'prestar_contas', 'devolver_prestacao', 'devolver_sobra', 'liquidar']
    expect([...codigos, 'estornar'].map(textoDaAcaoDaSaida)).toEqual([
      'Enviar recurso',
      'Prestar contas',
      'Devolver prestação',
      'Devolver sobra',
      'Liquidar',
      'Estornar',
    ])
    expect(textoDaSituacaoDaPrestacao('VIGENTE')).toBe('Vigente')
    expect(textoDaSituacaoDaPrestacao('DEVOLVIDA')).toBe('Devolvida')
    expect(
      ['EM_ANDAMENTO', 'APROVADO', 'RECUSADO', 'CANCELADO'].map(textoDaSituacaoDoComplemento),
    ).toEqual(['Em andamento', 'Aprovado', 'Recusado', 'Cancelado'])
  })

  it.each([
    ['SAIDA_ABERTA', 'Saída aberta'],
    ['RECURSO_ENVIADO', 'Recurso enviado'],
    ['PRESTACAO_REGISTRADA', 'Prestação de contas registrada'],
    ['PRESTACAO_DEVOLVIDA', 'Prestação devolvida para correção'],
    ['PRESTACAO_ATRASADA_NOTIFICADA', 'Prestação atrasada notificada'],
    ['DEVOLUCAO_REGISTRADA', 'Devolução registrada'],
    ['COMPLEMENTO_SOLICITADO', 'Complemento solicitado'],
    ['COMPLEMENTO_APROVADO', 'Complemento aprovado'],
    ['COMPLEMENTO_RECUSADO', 'Complemento recusado'],
    ['COMPLEMENTO_CANCELADO', 'Complemento cancelado'],
    ['SAIDA_LIQUIDADA', 'Saída liquidada'],
    ['SAIDA_CANCELADA', 'Saída cancelada'],
    ['ESTORNO_REGISTRADO', 'Estorno registrado'],
    ['ORCAMENTO_DE_EVENTO_CANCELADO', 'Orçamento do evento cancelado'],
    ['CODIGO_NOVO', 'CODIGO_NOVO'],
  ])('rotula %s no histórico da saída com o texto do site', (codigo, texto) => {
    expect(textoDaAcaoNoHistoricoDaSaida(codigo)).toBe(texto)
  })

  it('dá texto ao alvo do estorno e ao tipo e ao estado do lançamento', () => {
    expect(['SAIDA', 'ENTRADA', 'COBRANCA'].map(textoDoAlvoDoEstorno)).toEqual([
      'Saída',
      'Entrada',
      'Cobrança',
    ])
    expect(textoDoTipoDoLancamento('ENTRADA', 'DEVOLUCAO')).toBe('Entrada (devolução)')
    expect(textoDoTipoDoLancamento('ESTORNO', 'SAIDA')).toBe('Estorno')
    expect(textoDoTipoDoLancamento('COBRANCA', null)).toBe('Cobrança')
    expect(
      ['EM_ABERTO', 'EM_VALIDACAO', 'REALIZADO', 'ENCERRADO_SEM_VALOR', 'ESTORNADO'].map(
        textoDoEstadoDoLancamento,
      ),
    ).toEqual(['Em aberto', 'Em validação', 'Realizado', 'Encerrado sem valor', 'Estornado'])
    expect(tomDoEstadoDoLancamento('REALIZADO')).toBe('ok')
    expect(TEXTOS.realizadoValor('R$ 5,00')).toBe('Realizado: R$ 5,00')
    expect(TEXTOS.realizadoEm('05/12/2026')).toBe('Realizado em 05/12/2026')
    expect(TEXTOS.nenhumLancamento).toBe('Nenhum lançamento com esses filtros.')
    expect(TEXTOS.nenhumEstorno).toBe('Nenhum estorno registrado.')
  })

  it('usa os tipos de decisão do arquivo fechado', () => {
    expect(TIPOS_DE_DECISAO_DA_SAIDA).toEqual({
      devolver_prestacao: 'financeiro.prestacao_devolver',
      estornar: 'financeiro.estornar',
    })
  })
})
