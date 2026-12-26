import { ErroDaApi } from '@/api/erros'
import { mensagemDoErro, TEXTOS } from '@/textos'

// Os literais esperados ficam escritos aqui. Conferi-los contra o catálogo da especificação é parte da
// revisão.
describe('textos das aprovações no app', () => {
  it.each([
    ['abaAprovacoes', 'Aprovações'],
    ['aprovacoesTitulo', 'Aprovações'],
    ['opcaoPendencias', 'Pendências'],
    ['opcaoTodas', 'Todas'],
    ['nadaParaDecidir', 'Nada para decidir agora.'],
    ['filtros', 'Filtros'],
    ['filtroTipo', 'Tipo'],
    ['filtroTodosOsTipos', 'Todos'],
    ['filtroSituacao', 'Situação'],
    ['filtroTodasAsSituacoes', 'Todas'],
    ['soAsMinhas', 'Só as minhas'],
    ['limparFiltros', 'Limpar filtros'],
    ['nenhumaSolicitacao', 'Nenhuma solicitação encontrada.'],
    ['solicitacaoTitulo', 'Solicitação'],
    ['rotuloSituacao', 'Situação'],
    ['visaoDoCaixa', 'Visão do caixa'],
    ['entradasValidadas', 'Entradas validadas'],
    ['saidasLiquidadas', 'Saídas liquidadas'],
    ['comprometido', 'Comprometido'],
    ['acoesTitulo', 'Ações'],
    ['versoesTitulo', 'Versões'],
    ['rotuloValor', 'Valor'],
    ['rotuloAutor', 'Autor'],
    ['rotuloCriadaEm', 'Criada em'],
    ['rotuloJustificativa', 'Justificativa'],
    ['rotuloConteudo', 'Conteúdo'],
    ['historicoTitulo', 'Histórico'],
    ['sistema', 'Sistema'],
    ['rotuloDescricao', 'Descrição'],
    ['rotuloCategoria', 'Categoria'],
    ['rotuloSetor', 'Setor'],
    ['rotuloItens', 'Itens'],
    ['rotuloTotal', 'Total'],
    ['abrirCotacao', 'Abrir cotação'],
    ['aprovacaoPropria', ' (aprovação própria)'],
    ['semDecisao', 'Sem decisão ainda.'],
    ['campoMotivo', 'Motivo'],
    ['escolhaUmMotivo', 'Escolha um motivo'],
    ['campoMensagemAoSolicitante', 'Mensagem ao solicitante'],
    ['campoTetoSugerido', 'Teto sugerido (opcional)'],
    ['campoTextoOpcional', 'Texto (opcional)'],
    ['campoJustificativa', 'Justificativa'],
    ['campoMotivoDoCancelamento', 'Motivo do cancelamento'],
    ['avisoRetirar', 'A solicitação sai da fila e volta à análise quando você a reenviar.'],
    ['confirmar', 'Confirmar'],
    ['fechar', 'Fechar'],
    ['solicitacaoAtualizada', 'Pronto: a solicitação foi atualizada.'],
    ['reenviarOuEditarNoSite', 'Para reenviar ou editar esta solicitação, use o site.'],
    ['abrindoArquivo', 'Abrindo o arquivo…'],
    ['semVisualizador', 'Nenhum app deste aparelho abre este arquivo.'],
    ['naoAbriuArquivo', 'Não foi possível abrir o arquivo.'],
  ] as const)('%s tem o texto do catálogo', (chave, texto) => {
    expect(TEXTOS[chave]).toBe(texto)
  })

  it('os textos com valor montam a frase do catálogo', () => {
    expect(TEXTOS.emAnalise(3)).toBe('3 em análise')
    expect(TEXTOS.aguardandoDesde('08/12/2026, 10:00')).toBe('Aguardando desde 08/12/2026, 10:00')
    expect(TEXTOS.filtrosAtivos(2)).toBe('Filtros (2)')
    expect(TEXTOS.atualizadaEm('08/12/2026, 10:00')).toBe('Atualizada em 08/12/2026, 10:00')
    expect(TEXTOS.seloDeSituacao('Em análise')).toBe('Situação: Em análise')
    expect(TEXTOS.solicitante('Ana')).toBe('Solicitante: Ana')
    expect(TEXTOS.aprovadorIndicado('Bruno')).toBe('Aprovador indicado: Bruno')
    expect(TEXTOS.versaoDaSolicitacao(2, 'Bolas')).toBe('Versão 2: Bolas')
    expect(TEXTOS.abrirCotacaoComNome('cotacao.pdf')).toBe('Abrir cotação (cotacao.pdf)')
    expect(TEXTOS.decisaoPor('Aprovada', 'Bruno', '08/12/2026, 10:00')).toBe(
      'Aprovada por Bruno em 08/12/2026, 10:00',
    )
    expect(TEXTOS.motivoDaDecisao('Dentro do orçamento')).toBe('Motivo: Dentro do orçamento')
    expect(TEXTOS.mensagemDaDecisao('Reduza o valor')).toBe('Mensagem: Reduza o valor')
    expect(TEXTOS.tetoSugerido('R$ 120,00')).toBe('Teto sugerido: R$ 120,00')
  })

  it('as situações, as decisões, as ações do histórico e os botões são os do site', () => {
    expect(TEXTOS.situacoesDaSolicitacao).toEqual({
      EM_ANALISE: 'Em análise',
      RETIRADA: 'Retirada',
      CONTESTADA: 'Contestada',
      RECUSADA: 'Recusada',
      APROVADA: 'Aprovada',
      EM_EXECUCAO: 'Em execução',
      ENCERRADA: 'Encerrada',
      CANCELADA: 'Cancelada',
    })
    expect(TEXTOS.decisoesDaSolicitacao).toEqual({
      APROVAR: 'Aprovada',
      CONTESTAR: 'Contestada',
      RECUSAR: 'Recusada',
    })
    expect(TEXTOS.acoesDoHistorico).toEqual({
      SOLICITACAO_ENVIADA: 'Enviada',
      APROVADOR_INDICADO: 'Aprovador indicado',
      SOLICITACAO_RETIRADA: 'Retirada',
      SOLICITACAO_REENVIADA: 'Reenviada',
      SOLICITACAO_REABERTA: 'Reaberta',
      SOLICITACAO_EDITADA: 'Editada',
      SOLICITACAO_CANCELADA: 'Cancelada',
      SOLICITACAO_APROVADA: 'Aprovada',
      SOLICITACAO_CONTESTADA: 'Contestada',
      SOLICITACAO_RECUSADA: 'Recusada',
      SOLICITACAO_EM_EXECUCAO: 'Em execução',
      SOLICITACAO_ENCERRADA: 'Encerrada',
    })
    expect(TEXTOS.acoesDaSolicitacao).toEqual({
      aprovar: 'Aprovar',
      contestar: 'Contestar',
      recusar: 'Recusar',
      retirar: 'Retirar',
      reabrir: 'Reabrir',
      cancelar: 'Cancelar',
    })
  })

  it.each([
    ['PERMISSION_DENIED', 'Você não tem permissão para fazer isso.'],
    ['NOT_FOUND', 'Não encontrado. Volte e abra o item pela lista, ou confira o link.'],
    ['APROVADOR_INVALIDO', 'Escolha outro diretor ativo com cargo como aprovador indicado.'],
  ])('%s mostra o texto do site', (codigo, texto) => {
    expect(mensagemDoErro(new ErroDaApi(403, codigo, 'mensagem da API'))).toBe(texto)
  })

  it('código de situação do motor sem texto no catálogo mostra a mensagem da API', () => {
    const erro = new ErroDaApi(422, 'NAO_ESTA_EM_ANALISE', 'A solicitação não está em análise.')
    expect(mensagemDoErro(erro)).toBe('A solicitação não está em análise.')
  })
})
