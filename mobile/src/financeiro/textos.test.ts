import { ErroDaApi } from '@/api/erros'
import { mensagemDoErro, TEXTOS } from '@/textos'

import { mensagemDoErroDaCobranca } from './erros'
import {
  textoDaAcaoDaCobranca,
  textoDaAcaoNoHistoricoCobranca,
  textoDaFormaDePagamento,
  textoDaSituacaoDaCobranca,
  textoDaSituacaoDoPagamento,
  textoDaSituacaoDoQuestionamento,
} from './rotulos'

describe('textos e mensagens de erro do financeiro', () => {
  it.each([
    ['SO_O_DEVEDOR', 'Só o devedor da cobrança pode executar esta ação.'],
    ['DEVEDOR_NAO_VALIDA', 'O devedor não pode validar nem rejeitar o próprio pagamento.'],
    ['DEVEDOR_NAO_DECIDE', 'O devedor não pode decidir a própria cobrança.'],
    ['VALOR_INVALIDO', 'O valor precisa ser maior que zero.'],
    ['VENCIMENTO_NO_PASSADO', 'A data de vencimento não pode estar no passado.'],
    ['PARCELAS_INVALIDAS', 'Informe ao menos uma parcela válida.'],
    ['DEVEDOR_INATIVO', 'O diretor devedor está inativo.'],
    ['RECEBEDOR_INVALIDO', 'Escolha um recebedor ativo que não seja o próprio devedor.'],
    ['CATEGORIA_INATIVA', 'Esta categoria está inativa.'],
    ['CHAVE_PIX_INATIVA', 'Esta chave Pix está inativa.'],
    [
      'CHAVE_PIX_PADRAO_NAO_CONFIGURADA',
      'Falta marcar a chave Pix padrão do clube, em “Mais”, “Chaves Pix”. Se essa opção não aparece para ' +
        'você, peça ao administrador do clube.',
    ],
    ['NAO_ACEITA_PAGAMENTO', 'Esta cobrança não aceita pagamento nesta situação.'],
    ['NAO_ESTA_EM_VALIDACAO', 'Este item não está aguardando validação.'],
    ['NAO_ACEITA_QUESTIONAMENTO', 'Esta cobrança não aceita questionamento agora.'],
    ['QUESTIONAMENTO_JA_ABERTO', 'Já existe um questionamento aberto para esta cobrança.'],
    ['SEM_QUESTIONAMENTO_ABERTO', 'Não há questionamento aberto nesta cobrança.'],
    ['NAO_PODE_ISENTAR', 'Não é possível isentar esta cobrança agora.'],
    ['SEM_CONVOCACAO_ABERTA', 'Não há convocação aberta para esta cobrança.'],
    ['NAO_ESTA_ATRASADA', 'Esta ação só vale para cobranças atrasadas.'],
    ['NAO_ESTA_PAGA', 'O recibo só fica disponível após a validação do pagamento.'],
    ['NAO_PODE_ESTORNAR', 'Este registro não pode ser estornado nesta situação.'],
    ['JUSTIFICATIVA_OBRIGATORIA', 'Informe a justificativa para concluir esta ação.'],
  ])('traduz o código global %s exatamente conforme o catálogo', (codigo, esperado) => {
    expect(mensagemDoErro(new ErroDaApi(422, codigo, 'mensagem crua'))).toBe(esperado)
  })

  it('distingue NAO_PODE_CANCELAR entre solicitação e cobrança', () => {
    const erro = new ErroDaApi(422, 'NAO_PODE_CANCELAR', 'Mensagem da API para solicitação.')
    expect(mensagemDoErro(erro)).toBe('Mensagem da API para solicitação.')
    expect(mensagemDoErroDaCobranca(erro)).toBe('Não é possível cancelar esta cobrança agora.')
  })

  it('expõe os rótulos das situações, formas, ações e os 16 códigos reais do histórico', () => {
    expect(TEXTOS.abaFinanceiro).toBe('Financeiro')
    expect(TEXTOS.opcaoMinhasCobrancas).toBe('Minhas')
    expect(TEXTOS.opcaoCobrancas).toBe('Gestão')
    expect(TEXTOS.cobrancaAtualizada).toBe('Pronto: a cobrança foi atualizada.')
    expect(TEXTOS.codigoPixCopiado).toBe('Código Pix copiado.')
    expect(TEXTOS.semPermissaoCamera).toBe('Sem a permissão da câmera. Escolha da galeria ou um arquivo.')
    expect(TEXTOS.fotoPerdida).toBe('A foto não chegou. Tente de novo.')
    expect(TEXTOS.falhaPrepararFoto).toBe('Não foi possível usar esta foto. Escolha outra.')

    expect(textoDaSituacaoDaCobranca('ABERTA')).toBe('Aberta')
    expect(textoDaSituacaoDaCobranca('EM_VALIDACAO')).toBe('Em validação')
    expect(textoDaSituacaoDaCobranca('ATRASADA')).toBe('Atrasada')
    expect(textoDaSituacaoDaCobranca('PAGA')).toBe('Paga')
    expect(textoDaSituacaoDaCobranca('ISENTA')).toBe('Isenta')
    expect(textoDaSituacaoDaCobranca('CANCELADA')).toBe('Cancelada')
    expect(textoDaSituacaoDaCobranca('PERDOADA')).toBe('Perdoada')
    expect(textoDaSituacaoDaCobranca('RENEGOCIADA')).toBe('Renegociada')
    expect(textoDaSituacaoDaCobranca('ESTORNADA')).toBe('Estornada')

    expect(textoDaFormaDePagamento('COMPROVANTE')).toBe('Comprovante')
    expect(textoDaFormaDePagamento('EM_MAO')).toBe('Em mão')
    expect(textoDaSituacaoDoPagamento('EM_VALIDACAO')).toBe('Em validação')
    expect(textoDaSituacaoDoPagamento('VALIDADO')).toBe('Validado')
    expect(textoDaSituacaoDoPagamento('REJEITADO')).toBe('Rejeitado')
    expect(textoDaSituacaoDoQuestionamento('ABERTO')).toBe('Aberto')
    expect(textoDaSituacaoDoQuestionamento('DECIDIDO')).toBe('Decidido')

    expect(textoDaAcaoDaCobranca('registrar_pagamento')).toBe('Registrar pagamento')
    expect(textoDaAcaoDaCobranca('validar_pagamento')).toBe('Validar pagamento')
    expect(textoDaAcaoDaCobranca('rejeitar_pagamento')).toBe('Rejeitar pagamento')
    expect(textoDaAcaoDaCobranca('questionar')).toBe('Questionar')
    expect(textoDaAcaoDaCobranca('decidir_questionamento')).toBe('Decidir questionamento')
    expect(textoDaAcaoDaCobranca('isentar')).toBe('Isentar')
    expect(textoDaAcaoDaCobranca('cancelar')).toBe('Cancelar')
    expect(textoDaAcaoDaCobranca('justificar_divida')).toBe('Justificar dívida')
    expect(textoDaAcaoDaCobranca('perdoar')).toBe('Perdoar')
    expect(textoDaAcaoDaCobranca('renegociar')).toBe('Renegociar')
    expect(textoDaAcaoDaCobranca('manter_divida')).toBe('Manter dívida')
    expect(textoDaAcaoDaCobranca('estornar')).toBe('Estornar')

    const historicoEsperado: Record<string, string> = {
      COBRANCA_CRIADA: 'Cobrança criada',
      COBRANCA_PAGAMENTO_REGISTRADO: 'Pagamento registrado',
      COBRANCA_PAGAMENTO_VALIDADO: 'Pagamento validado',
      COBRANCA_PAGAMENTO_REJEITADO: 'Pagamento rejeitado',
      COBRANCA_ATRASADA: 'Cobrança atrasada',
      COBRANCA_QUESTIONADA: 'Questionamento aberto',
      COBRANCA_QUESTIONAMENTO_DECIDIDO: 'Questionamento decidido',
      COBRANCA_ISENTA: 'Cobrança isenta',
      COBRANCA_CANCELADA: 'Cobrança cancelada',
      COBRANCA_DEVEDOR_CONVOCADO: 'Devedor convocado',
      COBRANCA_DIVIDA_JUSTIFICADA: 'Dívida justificada',
      COBRANCA_PERDOADA: 'Cobrança perdoada',
      COBRANCA_RENEGOCIADA: 'Cobrança renegociada',
      COBRANCA_DIVIDA_MANTIDA: 'Dívida mantida',
      COBRANCA_GERADA_RECORRENCIA: 'Cobrança gerada pela recorrência',
      COBRANCA_ESTORNADA: 'Cobrança estornada',
    }
    for (const [codigo, esperado] of Object.entries(historicoEsperado)) {
      expect(textoDaAcaoNoHistoricoCobranca(codigo)).toBe(esperado)
    }
    expect(textoDaAcaoNoHistoricoCobranca('ACAO_DESCONHECIDA')).toBe('ACAO_DESCONHECIDA')
  })
})
