import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from './App'
import { ACAO_FINANCEIRA_AUDITADA, rotuloDaAcao, rotuloDaAcaoFinanceira } from './mensagens'
import { DIRETOR, SEM_GOOGLE, simularApi } from './test/api'

// Códigos que o backend/financeiro grava na auditoria (campo `acao`), levantados do código da API.
const CODIGOS_GRAVADOS_PELA_API = [
  // cobrança
  'COBRANCA_CRIADA',
  'COBRANCA_GERADA_RECORRENCIA',
  'COBRANCA_CANCELADA',
  'COBRANCA_ISENTA',
  'COBRANCA_ATRASADA',
  'COBRANCA_DEVEDOR_CONVOCADO',
  'COBRANCA_DIVIDA_JUSTIFICADA',
  'COBRANCA_PERDOADA',
  'COBRANCA_RENEGOCIADA',
  'COBRANCA_DIVIDA_MANTIDA',
  'COBRANCA_QUESTIONADA',
  'COBRANCA_QUESTIONAMENTO_DECIDIDO',
  'COBRANCA_PAGAMENTO_REGISTRADO',
  'COBRANCA_PAGAMENTO_VALIDADO',
  'COBRANCA_PAGAMENTO_REJEITADO',
  'COBRANCA_ESTORNADA',
  // entrada
  'ENTRADA_REGISTRADA',
  'ENTRADA_VALIDADA',
  'ENTRADA_REJEITADA',
  'ENTRADA_ESTORNADA',
  // saída
  'SAIDA_ABERTA',
  'SAIDA_CANCELADA',
  'SAIDA_LIQUIDADA',
  'SAIDA_ESTORNADA',
  'COTACAO_ENVIADA',
  'ORCAMENTO_DE_EVENTO_CANCELADO',
  'RECURSO_ENVIADO',
  'PRESTACAO_REGISTRADA',
  'PRESTACAO_DEVOLVIDA',
  'PRESTACAO_ATRASADA_NOTIFICADA',
  'DEVOLUCAO_REGISTRADA',
  'COMPLEMENTO_SOLICITADO',
  'COMPLEMENTO_APROVADO',
  'COMPLEMENTO_RECUSADO',
  'COMPLEMENTO_CANCELADO',
  'COMPLEMENTO_REABERTO',
  // estorno, recorrência e suspensão
  'ESTORNO_REGISTRADO',
  'RECORRENCIA_CRIADA',
  'RECORRENCIA_ALTERADA',
  'RECORRENCIA_DESATIVADA',
  'SUSPENSAO_CRIADA',
  'SUSPENSAO_ENCERRADA',
  'SUSPENSAO_ENCERRADA_DESATIVACAO',
]

describe('rótulos do histórico do usuário e do convite', () => {
  it.each([
    ['CADASTRO_CONCLUIDO', 'Cadastro concluído'],
    ['SENHA_REDEFINIDA', 'Senha redefinida'],
    ['TELEFONE_ALTERADO', 'Telefone alterado'],
    ['PERFIL_CONSULTADO', 'Perfil consultado'],
    ['CONVITE_USADO', 'Convite usado'],
  ])('%s', (codigo, rotulo) => {
    expect(rotuloDaAcao(codigo)).toBe(rotulo)
  })
})

describe('rótulos do histórico financeiro', () => {
  it.each(CODIGOS_GRAVADOS_PELA_API)('o código %s gravado pela API tem rótulo', (codigo) => {
    const rotulo = rotuloDaAcaoFinanceira(codigo)
    expect(rotulo).not.toBe(codigo)
    expect(rotulo).not.toMatch(/^[A-Z_]+$/)
  })

  it('nenhuma chave do mapa é um código que a API não grava', () => {
    const sobras = Object.keys(ACAO_FINANCEIRA_AUDITADA).filter(
      (chave) => !CODIGOS_GRAVADOS_PELA_API.includes(chave),
    )
    expect(sobras).toEqual([])
  })

  it('o detalhe da cobrança mostra o rótulo, e não o código, de uma ação questionada', async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: DIRETOR },
      ...SEM_GOOGLE,
      'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
      'GET /financeiro/cobrancas/cob-9/': {
        id: 'cob-9',
        devedor: { id: 'u-3', nome: 'Bia Devedora' },
        categoria_id: 'cat-1',
        categoria_nome: 'Mensalidade',
        descricao: 'Mensalidade cob-9',
        valor: '150.00',
        vencimento: '2026-12-10',
        situacao: 'ABERTA',
        tem_questionamento_aberto: false,
        tem_convocacao_aberta: false,
        recorrencia_id: null,
        competencia: '',
        cobranca_origem_id: null,
        criada_em: '2026-11-14T10:00:00-03:00',
        limite_de_inadimplencia: 30,
        chave_pix_id: 'pix-1',
        pix_chave: 'pix@clube.org.br',
        pix_nome_recebedor: 'CLUBE ATLETICO',
        pix_cidade: 'SAO PAULO',
        pix_copia_e_cola: '00020126380014br.gov.bcb.pix',
        qrcode_svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>',
        pausada_por_questionamento_em: null,
        dias_pausados_inadimplencia: 0,
        isencao: null,
        cancelamento: null,
        perdao: null,
        paga_em: null,
        encerrada_em: null,
        atualizada_em: '2026-11-14T10:00:00-03:00',
        pagamentos: [],
        questionamentos: [],
        convocacao: null,
        renegociacao: null,
        parcelas: [],
        acoes: [],
      },
      'GET /financeiro/cobrancas/cob-9/historico/': [
        {
          acao: 'COBRANCA_QUESTIONADA',
          ator: { id: 'u-1', nome: 'Diretor' },
          justificativa: '',
          dados: {},
          criado_em: '2026-11-14T10:00:00-03:00',
        },
      ],
    })
    render(
      <MemoryRouter initialEntries={['/cobrancas/cob-9']}>
        <App />
      </MemoryRouter>,
    )
    const item = await screen.findByText(/— Diretor/)
    expect(item).toHaveTextContent('Questionamento aberto — Diretor')
    expect(item).not.toHaveTextContent('COBRANCA_QUESTIONADA')
  })
})
