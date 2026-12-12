import { TEXTOS } from '@/textos'

import { textoDaAcaoNoEvento, textoDaSituacaoDoEvento } from './rotulos'

// Os literais esperados ficam escritos aqui. Conferi-los contra o catálogo da especificação é parte da
// revisão.
describe('textos dos eventos', () => {
  it.each([
    [TEXTOS.secaoClube, 'Clube'],
    [TEXTOS.inicioEventos, 'Eventos'],
    [TEXTOS.eventosTitulo, 'Eventos'],
    [TEXTOS.proporEvento, 'Propor evento'],
    [TEXTOS.opcaoCalendario, 'Calendário'],
    [TEXTOS.opcaoTodosOsEventos, 'Todos os eventos'],
    [TEXTOS.mesAnterior, 'Mês anterior'],
    [TEXTOS.proximoMes, 'Próximo mês'],
    [TEXTOS.nomeDoMes('dezembro', 2026), 'dezembro de 2026'],
    [TEXTOS.cabecalhoDoDia('Sáb', '12/12/2026'), 'Sáb, 12/12/2026'],
    [TEXTOS.hoje, 'Hoje'],
    [TEXTOS.horaELocal('19:30', 'Sede'), '19:30 · Sede'],
    [TEXTOS.dataHoraELocal('12/12/2026', '19:30', 'Sede'), '12/12/2026 às 19:30 · Sede'],
    [TEXTOS.realizado, 'Realizado'],
    [TEXTOS.nenhumEventoNoMes, 'Nenhum evento neste mês.'],
    [TEXTOS.nenhumEventoEncontrado, 'Nenhum evento encontrado.'],
    [TEXTOS.linhaDoEvento('12/12/2026', '19:30', 'Sede', 'Jogo'), '12/12/2026 às 19:30 · Sede · Jogo'],
    [TEXTOS.envolveCustoSufixo, ' · envolve custo'],
    [TEXTOS.propostoPor('Ana'), 'Proposto por Ana'],
    [TEXTOS.realizadoEmPor('12/12/2026', 'Ana'), 'Realizado em 12/12/2026 por Ana'],
    [TEXTOS.motivoDoEvento('Chuva'), 'Motivo: Chuva'],
    [TEXTOS.canceladoPeloSistema('A data passou'), 'Cancelado pelo sistema: A data passou'],
    [TEXTOS.canceladoPor('Ana', 'Chuva'), 'Cancelado por Ana: Chuva'],
    [TEXTOS.solicitacaoDoEvento, 'Solicitação do evento'],
    [TEXTOS.orcamentoDoEvento, 'Orçamento'],
    [TEXTOS.versaoDecidida(2, 'Aprovada', 'Ana'), 'Versão 2: Aprovada por Ana'],
    [TEXTOS.verASolicitacao, 'Ver a solicitação'],
    [TEXTOS.saidaComSituacao('Aguardando envio'), 'Saída: Aguardando envio'],
    [TEXTOS.aprovadoValor('R$ 10,00'), 'Aprovado: R$ 10,00'],
    [TEXTOS.enviadoValor('R$ 0,00'), 'Enviado: R$ 0,00'],
    [TEXTOS.abrirASaida, 'Abrir a saída'],
    [TEXTOS.presencasTitulo, 'Presenças'],
    [TEXTOS.vao('Ana'), 'Vão: Ana'],
    [TEXTOS.naoVao('Bia'), 'Não vão: Bia'],
    [TEXTOS.naoResponderam('ninguém'), 'Não responderam: ninguém'],
    [TEXTOS.ninguem, 'ninguém'],
    [TEXTOS.vou, 'Vou'],
    [TEXTOS.naoVou, 'Não vou'],
    [TEXTOS.campoJustificativaDoEvento, 'Justificativa'],
    [TEXTOS.campoDataEmQueAconteceu, 'Data em que aconteceu (opcional)'],
    [TEXTOS.campoMotivoDataDiferente, 'Motivo da data diferente'],
    [TEXTOS.campoMotivoCancelamento, 'Motivo do cancelamento'],
    [TEXTOS.editarEventoTitulo, 'Editar evento'],
    [TEXTOS.campoTituloDoEvento, 'Título'],
    [TEXTOS.campoDescricaoOpcional, 'Descrição (opcional)'],
    [TEXTOS.campoDataDoEvento, 'Data (dd/mm/aaaa)'],
    [TEXTOS.campoHoraDoEvento, 'Hora (hh:mm)'],
    [TEXTOS.campoLocal, 'Local'],
    [TEXTOS.campoCategoriaDoEvento, 'Categoria'],
    [TEXTOS.campoEnvolveCusto, 'Envolve custo'],
    [TEXTOS.campoJustificativaSeRecusado, 'Justificativa (obrigatória se recusado)'],
    [TEXTOS.salvarEdicao, 'Salvar edição'],
    [TEXTOS.abrirOrcamento, 'Abrir orçamento'],
    [TEXTOS.campoDescricaoDoOrcamento, 'Descrição do orçamento'],
    [TEXTOS.descricaoSugeridaDoOrcamento('Festa'), 'Orçamento: Festa'],
    [TEXTOS.eventoAtualizado, 'Pronto: o evento foi atualizado.'],
    [TEXTOS.orcamentoAberto, 'Orçamento aberto.'],
    [TEXTOS.conteudoDoEvento, 'Conteúdo do evento'],
    [TEXTOS.rotuloTitulo, 'Título'],
    [TEXTOS.rotuloDataEHora, 'Data e hora'],
    [TEXTOS.rotuloLocal, 'Local'],
    [TEXTOS.rotuloCategoriaDoEvento, 'Categoria'],
    [TEXTOS.envolveCusto, 'Envolve custo'],
    [TEXTOS.semCusto, 'Sem custo'],
    [TEXTOS.dataEHora('12/12/2026', '19:30'), '12/12/2026 às 19:30'],
    [TEXTOS.abrirOEvento, 'Abrir o evento'],
  ])('%j é o texto do catálogo', (texto, esperado) => {
    expect(texto).toBe(esperado)
  })

  it('os meses e os dias da semana', () => {
    expect(TEXTOS.meses).toEqual([
      'janeiro',
      'fevereiro',
      'março',
      'abril',
      'maio',
      'junho',
      'julho',
      'agosto',
      'setembro',
      'outubro',
      'novembro',
      'dezembro',
    ])
    expect(TEXTOS.diasDaSemana).toEqual(['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'])
  })

  it.each([
    ['EM_APROVACAO', 'Em aprovação'],
    ['PUBLICADO', 'Publicado'],
    ['RECUSADO', 'Recusado'],
    ['REALIZADO', 'Realizado'],
    ['CANCELADO', 'Cancelado'],
    ['OUTRA', 'OUTRA'],
  ])('a situação %s se lê %j', (situacao, esperado) => {
    expect(textoDaSituacaoDoEvento(situacao)).toBe(esperado)
  })

  it.each([
    ['editar', 'Editar evento'],
    ['reabrir', 'Reabrir evento'],
    ['vincular_orcamento', 'Abrir orçamento'],
    ['confirmar_realizacao', 'Confirmar realização'],
    ['cancelar', 'Cancelar evento'],
  ])('a ação %s se lê %j', (acao, esperado) => {
    expect(TEXTOS.acoesDoEvento[acao]).toBe(esperado)
  })

  it.each([
    ['EVENTO_PROPOSTO', 'Evento proposto'],
    ['EVENTO_EDITADO', 'Evento editado'],
    ['EVENTO_REABERTO', 'Evento reaberto'],
    ['ORCAMENTO_VINCULADO', 'Orçamento aberto'],
    ['ORCAMENTO_DESVINCULADO', 'Orçamento desligado do evento'],
    ['EVENTO_PUBLICADO', 'Evento publicado'],
    ['EVENTO_DESPUBLICADO', 'Evento saiu do calendário'],
    ['EVENTO_RECUSADO', 'Evento recusado'],
    ['PRESENCA_RESPONDIDA', 'Presença respondida'],
    ['EVENTO_REALIZADO', 'Evento realizado'],
    ['EVENTO_CANCELADO', 'Evento cancelado'],
    ['AVISO_DE_REALIZACAO_ENVIADO', 'Aviso de realização enviado'],
    ['CODIGO_NOVO', 'CODIGO_NOVO'],
  ])('a ação do histórico %s se lê %j', (acao, esperado) => {
    expect(textoDaAcaoNoEvento(acao)).toBe(esperado)
  })
})
