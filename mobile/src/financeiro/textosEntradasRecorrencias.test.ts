import { ErroDaApi } from '@/api/erros'
import { mensagemDoErro, TEXTOS } from '@/textos'

import { ordenarHistoricoMaisRecente } from './historico'
import {
  textoDaAcaoDaEntrada,
  textoDaAcaoNoHistoricoEntrada,
  textoDaAcaoNoHistoricoRecorrencia,
  textoDaAcaoNoHistoricoSuspensao,
  textoDaPeriodicidade,
  textoDaSituacaoDaEntrada,
  textoDaSituacaoDaSuspensao,
  tomDaSituacaoDaEntrada,
  tomDaSituacaoDaSuspensao,
} from './rotulos'
import { TIPOS_DE_DECISAO_DA_ENTRADA } from './tiposDeDecisao'

describe('textos de entradas, recorrências e suspensões', () => {
  it.each([
    ['REGISTRADOR_NAO_VALIDA', 'Quem registrou a entrada não pode validá-la.'],
    ['SUSPENSAO_JA_ENCERRADA', 'Esta suspensão já foi encerrada.'],
    ['JA_ESTA_INATIVO', 'Este item já está inativo.'],
    ['EVIDENCIA_OBRIGATORIA', 'Anexe o comprovante ou descreva a justificativa.'],
  ])('traduz o código %s com o mesmo texto do site', (codigo, esperado) => {
    expect(mensagemDoErro(new ErroDaApi(422, codigo, 'mensagem crua'))).toBe(esperado)
  })

  it('expõe as opções da aba e as mensagens próprias do app', () => {
    expect(TEXTOS.opcaoEntradas).toBe('Entradas')
    expect(TEXTOS.opcaoRecorrencias).toBe('Recorrências')
    expect(TEXTOS.opcaoSuspensoes).toBe('Suspensões')
    expect(TEXTOS.entradaRegistrada).toBe('Entrada registrada.')
    expect(TEXTOS.entradaAtualizada).toBe('Pronto: a entrada foi atualizada.')
    expect(TEXTOS.recorrenciaCriada).toBe('Recorrência criada.')
    expect(TEXTOS.recorrenciaAtualizada).toBe('Pronto: a recorrência foi atualizada.')
    expect(TEXTOS.suspensaoCriada).toBe('Suspensão criada.')
    expect(TEXTOS.suspensaoAtualizada).toBe('Pronto: a suspensão foi atualizada.')
  })

  it('expõe os textos das telas de entradas', () => {
    expect(TEXTOS.totalValidado('R$ 1.500,00', 3)).toBe('Total validado: R$ 1.500,00 (3)')
    expect(TEXTOS.novaEntrada).toBe('Nova entrada')
    expect(TEXTOS.nenhumaEntrada).toBe('Nenhuma entrada encontrada.')
    expect(TEXTOS.devolucaoVinculada).toBe('Devolução vinculada a uma saída')
    expect(TEXTOS.entradaTitulo).toBe('Entrada')
    expect(TEXTOS.entradaDevolucaoTitulo).toBe('Entrada: devolução')
    expect(TEXTOS.rotuloOrigem).toBe('Origem')
    expect(TEXTOS.rotuloEvidencia).toBe('Evidência')
    expect(TEXTOS.registradaPor).toBe('Registrada por')
    expect(TEXTOS.decididaPor).toBe('Decidida por')
    expect(TEXTOS.abrirComprovante).toBe('Abrir comprovante')
    expect(TEXTOS.abrirComprovanteComNome('recibo.pdf')).toBe('Abrir comprovante (recibo.pdf)')
    expect(TEXTOS.registrarEntrada).toBe('Registrar entrada')
    expect(TEXTOS.campoOrigem).toBe('Origem')
    expect(TEXTOS.campoData).toBe('Data')
    expect(TEXTOS.campoEvidenciaTexto).toBe('Evidência em texto')
    expect(TEXTOS.campoComprovanteOpcional).toBe('Comprovante (opcional)')

    expect(textoDaSituacaoDaEntrada('EM_VALIDACAO')).toBe('Em validação')
    expect(textoDaSituacaoDaEntrada('VALIDADA')).toBe('Validada')
    expect(textoDaSituacaoDaEntrada('REJEITADA')).toBe('Rejeitada')
    expect(textoDaSituacaoDaEntrada('ESTORNADA')).toBe('Estornada')
    expect(textoDaSituacaoDaEntrada('OUTRA')).toBe('OUTRA')
    expect(tomDaSituacaoDaEntrada('EM_VALIDACAO')).toBe('aviso')
    expect(tomDaSituacaoDaEntrada('VALIDADA')).toBe('ok')
    expect(tomDaSituacaoDaEntrada('REJEITADA')).toBe('erro')
    expect(tomDaSituacaoDaEntrada('ESTORNADA')).toBe('erro')
    expect(tomDaSituacaoDaEntrada('OUTRA')).toBe('neutro')

    expect(textoDaAcaoDaEntrada('validar')).toBe('Validar entrada')
    expect(textoDaAcaoDaEntrada('rejeitar')).toBe('Rejeitar entrada')
    expect(textoDaAcaoDaEntrada('estornar')).toBe('Estornar entrada')
    expect(textoDaAcaoDaEntrada('outra')).toBe('outra')

    expect(textoDaAcaoNoHistoricoEntrada('ENTRADA_REGISTRADA')).toBe('Entrada registrada')
    expect(textoDaAcaoNoHistoricoEntrada('ENTRADA_VALIDADA')).toBe('Entrada validada')
    expect(textoDaAcaoNoHistoricoEntrada('ENTRADA_REJEITADA')).toBe('Entrada rejeitada')
    expect(textoDaAcaoNoHistoricoEntrada('ENTRADA_ESTORNADA')).toBe('Entrada estornada')
    expect(textoDaAcaoNoHistoricoEntrada('ACAO_DESCONHECIDA')).toBe('ACAO_DESCONHECIDA')
  })

  it('expõe os textos das telas de recorrências e os códigos reais do histórico', () => {
    expect(TEXTOS.novaRecorrencia).toBe('Nova recorrência')
    expect(TEXTOS.editarRecorrencia).toBe('Editar recorrência')
    expect(TEXTOS.nenhumaRecorrencia).toBe('Nenhuma recorrência encontrada.')
    expect(TEXTOS.opcaoAtivas).toBe('Ativas')
    expect(TEXTOS.opcaoTodas).toBe('Todas')
    expect(TEXTOS.filtroPessoa).toBe('Pessoa')
    expect(TEXTOS.filtroTodasAsPessoas).toBe('Todas')
    expect(TEXTOS.seloAtiva).toBe('Ativa')
    expect(TEXTOS.seloInativa).toBe('Inativa')
    expect(TEXTOS.diaDoVencimento(10)).toBe('Dia 10')
    expect(TEXTOS.mesDoVencimento(3)).toBe('Mês 3')
    expect(TEXTOS.editar).toBe('Editar')
    expect(TEXTOS.desativar).toBe('Desativar')
    expect(TEXTOS.historicoTitulo).toBe('Histórico')
    expect(TEXTOS.avisoDesativarRecorrencia).toBe(
      'A recorrência para de gerar novas cobranças; as já geradas continuam.',
    )
    expect(TEXTOS.campoPessoa).toBe('Pessoa')
    expect(TEXTOS.campoPeriodicidade).toBe('Periodicidade')
    expect(TEXTOS.campoDiaDoVencimento).toBe('Dia do vencimento')
    expect(TEXTOS.campoMesDoVencimento).toBe('Mês do vencimento')
    expect(TEXTOS.campoAntecedencia).toBe('Antecedência (dias)')
    expect(TEXTOS.campoAPartirDe).toBe('A partir de (opcional)')
    expect(TEXTOS.criarRecorrencia).toBe('Criar recorrência')
    expect(TEXTOS.salvarAlteracoes).toBe('Salvar alterações')
    expect(TEXTOS.historicoDaRecorrencia).toBe('Histórico da recorrência')
    expect(TEXTOS.nenhumRegistro).toBe('Nenhum registro encontrado.')

    expect(textoDaPeriodicidade('MENSAL')).toBe('Mensal')
    expect(textoDaPeriodicidade('SEMANAL')).toBe('Semanal')
    expect(textoDaPeriodicidade('ANUAL')).toBe('Anual')
    expect(textoDaPeriodicidade('OUTRA')).toBe('OUTRA')

    expect(textoDaAcaoNoHistoricoRecorrencia('RECORRENCIA_CRIADA')).toBe('Recorrência criada')
    expect(textoDaAcaoNoHistoricoRecorrencia('RECORRENCIA_ALTERADA')).toBe('Recorrência alterada')
    expect(textoDaAcaoNoHistoricoRecorrencia('RECORRENCIA_DESATIVADA')).toBe('Recorrência desativada')
    expect(textoDaAcaoNoHistoricoRecorrencia('ACAO_DESCONHECIDA')).toBe('ACAO_DESCONHECIDA')
  })

  it('expõe os textos das telas de suspensões, sem a palavra diretor, e os códigos do histórico', () => {
    expect(TEXTOS.novaSuspensao).toBe('Nova suspensão')
    expect(TEXTOS.nenhumaSuspensao).toBe('Nenhuma suspensão encontrada.')
    expect(TEXTOS.opcaoVigentes).toBe('Vigentes')
    expect(TEXTOS.periodoDaSuspensao('01/12/2026', '31/12/2026')).toBe('01/12/2026 a 31/12/2026')
    expect(TEXTOS.suspensaoAPartirDe('01/12/2026')).toBe('A partir de 01/12/2026')
    expect(TEXTOS.encerrar).toBe('Encerrar')
    expect(TEXTOS.avisoEncerrarSuspensao).toBe(
      'Esta suspensão será encerrada e não impedirá as próximas cobranças.',
    )
    expect(TEXTOS.campoRecorrenciaOpcional).toBe('Recorrência (opcional)')
    expect(TEXTOS.todasAsRecorrenciasDaPessoa).toBe('Todas as recorrências da pessoa')
    expect(TEXTOS.campoInicio).toBe('Início')
    expect(TEXTOS.campoFimOpcional).toBe('Fim (opcional)')
    expect(TEXTOS.suspender).toBe('Suspender')
    expect(TEXTOS.historicoDaSuspensao).toBe('Histórico da suspensão')

    expect(textoDaSituacaoDaSuspensao('VIGENTE')).toBe('Vigente')
    expect(textoDaSituacaoDaSuspensao('ENCERRADA')).toBe('Encerrada')
    expect(textoDaSituacaoDaSuspensao('OUTRA')).toBe('OUTRA')
    expect(tomDaSituacaoDaSuspensao('VIGENTE')).toBe('aviso')
    expect(tomDaSituacaoDaSuspensao('ENCERRADA')).toBe('neutro')

    expect(textoDaAcaoNoHistoricoSuspensao('SUSPENSAO_CRIADA')).toBe('Suspensão criada')
    expect(textoDaAcaoNoHistoricoSuspensao('SUSPENSAO_ENCERRADA')).toBe('Suspensão encerrada')
    expect(textoDaAcaoNoHistoricoSuspensao('SUSPENSAO_ENCERRADA_DESATIVACAO')).toBe(
      'Suspensão encerrada por desativação',
    )
    expect(textoDaAcaoNoHistoricoSuspensao('ACAO_DESCONHECIDA')).toBe('ACAO_DESCONHECIDA')

    const textosDeSuspensao = [
      TEXTOS.novaSuspensao,
      TEXTOS.nenhumaSuspensao,
      TEXTOS.opcaoVigentes,
      TEXTOS.avisoEncerrarSuspensao,
      TEXTOS.campoRecorrenciaOpcional,
      TEXTOS.todasAsRecorrenciasDaPessoa,
      TEXTOS.campoInicio,
      TEXTOS.campoFimOpcional,
      TEXTOS.suspender,
      TEXTOS.historicoDaSuspensao,
      TEXTOS.filtroPessoa,
      TEXTOS.campoPessoa,
    ]
    for (const texto of textosDeSuspensao) expect(texto.toLowerCase()).not.toContain('diretor')
  })

  it('consulta os motivos de validar, rejeitar e estornar entrada pelos tipos de decisão (RN-011)', () => {
    expect(TIPOS_DE_DECISAO_DA_ENTRADA).toEqual({
      validar: 'financeiro.entrada_validar',
      rejeitar: 'financeiro.entrada_rejeitar',
      estornar: 'financeiro.estornar',
    })
  })
})

describe('ordem dos históricos', () => {
  const registro = (acao: string, criado_em: string) => ({
    acao,
    ator: null,
    justificativa: '',
    dados: {},
    criado_em,
  })

  it('mostra do mais recente para o mais antigo, mantendo a ordem inversa da API no empate', () => {
    const ordenados = ordenarHistoricoMaisRecente([
      registro('PRIMEIRO', '2026-12-01T10:00:00Z'),
      registro('TERCEIRO', '2026-12-03T10:00:00Z'),
      registro('EMPATE_A', '2026-12-02T10:00:00Z'),
      registro('EMPATE_B', '2026-12-02T10:00:00Z'),
    ])
    expect(ordenados.map((item) => item.acao)).toEqual(['TERCEIRO', 'EMPATE_B', 'EMPATE_A', 'PRIMEIRO'])
  })

  it('ordena pelo texto quando a data não é reconhecida', () => {
    const ordenados = ordenarHistoricoMaisRecente([registro('A', 'a'), registro('B', 'b')])
    expect(ordenados.map((item) => item.acao)).toEqual(['B', 'A'])
  })
})
