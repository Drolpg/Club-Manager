/** O que cada campo quer dizer. Os textos são os mesmos do aplicativo: quem mudar um muda o outro. */
export interface Explicacao {
  campo: string
  texto: string
}

const NO_MES = 'Só o que foi validado ou liquidado no mês mostrado.'

export const EXPLICACOES = {
  saldoLivre: {
    campo: 'Saldo livre',
    texto: 'O que dá para gastar hoje: o acumulado menos o comprometido.',
  },
  saldoAcumulado: {
    campo: 'Saldo acumulado',
    texto: 'Tudo o que já entrou menos tudo o que já saiu. Só conta entrada validada e gasto liquidado.',
  },
  comprometido: {
    campo: 'Comprometido',
    texto:
      'Dinheiro de gastos já aprovados e ainda não liquidados. Está reservado, mesmo que já tenha sido enviado.',
  },
  esperandoValidacao: {
    campo: 'Esperando validação',
    texto:
      'Pagamentos e entradas registrados que alguém ainda precisa conferir. Só entram no saldo depois de validados.',
  },
  entradasDoMes: { campo: 'Entradas do mês', texto: NO_MES },
  saidasDoMes: { campo: 'Saídas do mês', texto: NO_MES },
  inadimplencia: {
    campo: 'Inadimplência',
    texto: 'Cobranças vencidas e ainda não pagas. As que a pessoa questionou ficam de fora até a decisão.',
  },
  totalValidado: {
    campo: 'Total validado',
    texto: 'Soma das entradas já conferidas da lista, incluindo a devolução de sobras de gastos.',
  },
  origem: {
    campo: 'Origem',
    texto: 'De onde veio o dinheiro: um patrocínio, uma rifa, uma doação.',
  },
  evidencia: {
    campo: 'Evidência em texto',
    texto: 'Vale no lugar do comprovante: conte como o dinheiro entrou ou foi gasto.',
  },
  limiteDeInadimplencia: {
    campo: 'Limite de inadimplência',
    texto: 'Quantos dias depois do vencimento a pessoa ainda tem antes de ser convocada a se explicar.',
  },
  emValidacao: {
    campo: 'Em validação',
    texto: 'A pessoa disse que pagou. Falta alguém conferir o pagamento.',
  },
  isentar: {
    campo: 'Isentar',
    texto: 'Dispensa a pessoa de pagar esta cobrança. O saldo não muda, porque nada tinha entrado.',
  },
  cancelar: {
    campo: 'Cancelar',
    texto: 'Encerra a cobrança, que deixa de ser devida. O saldo não muda, porque nada tinha entrado.',
  },
  perdoar: {
    campo: 'Perdoar',
    texto:
      'Apaga a dívida em atraso: a pessoa não precisa mais pagar. O saldo não muda, porque nada tinha entrado.',
  },
  renegociar: {
    campo: 'Renegociar',
    texto: 'Encerra esta cobrança e cria parcelas no lugar. O saldo só muda quando as parcelas forem pagas.',
  },
  estornar: {
    campo: 'Estornar',
    texto: 'Desfaz um valor que já entrou, com um lançamento contrário. Ele sai do saldo na data do estorno.',
  },
  estornarGasto: {
    campo: 'Estornar gasto',
    texto:
      'Desfaz um gasto já liquidado, com um lançamento contrário. O valor volta ao saldo na data do estorno.',
  },
  diaDoVencimento: {
    campo: 'Dia do vencimento',
    texto: 'O dia em que cada cobrança vence. Na semanal, vai de 1 (segunda) a 7 (domingo).',
  },
  antecedencia: {
    campo: 'Antecedência',
    texto: 'Quantos dias antes do vencimento cada cobrança é criada.',
  },
  suspensao: {
    campo: 'Suspensão de cobrança',
    texto: 'Pausa a criação de novas cobranças recorrentes da pessoa. As que já existem continuam.',
  },
  prestacaoDeContas: {
    campo: 'Prestação de contas',
    texto: 'Quem recebeu o dinheiro diz quanto gastou e mostra o comprovante.',
  },
  sobra: {
    campo: 'Sobra',
    texto: 'O que foi enviado e não foi gasto. Precisa voltar para o clube antes de liquidar.',
  },
  complemento: {
    campo: 'Complemento',
    texto: 'Pedido de mais dinheiro, quando o gasto passou do que foi enviado.',
  },
  liquidar: {
    campo: 'Liquidar',
    texto: 'Encerra o gasto depois de conferir as contas. É quando ele sai do saldo acumulado.',
  },
  naoReembolsado: {
    campo: 'Valor não reembolsado',
    texto: 'O que foi gasto além do enviado e o clube não cobriu.',
  },
  aprovadorIndicado: {
    campo: 'Aprovador indicado',
    texto:
      'Quem vai decidir este pedido. A indicação é pedida porque você também poderia aprovar, e a decisão precisa ser de outra pessoa.',
  },
  contestar: {
    campo: 'Contestar',
    texto:
      'Devolve o pedido para a pessoa corrigir e enviar de novo. Recusar encerra o pedido, que só volta se for reaberto.',
  },
  autoAprovacao: {
    campo: 'Auto-aprovação',
    texto:
      'A pessoa pode aprovar o próprio pedido, nos tipos que já pode aprovar. A decisão fica marcada e o administrador é avisado.',
  },
  acessoTotal: {
    campo: 'Acesso total',
    texto:
      'Vale para todas as permissões, as de hoje e as futuras, menos a auto-aprovação. Cuidar de usuários, cargos, setores e permissões continua só com o administrador.',
  },
  cargo: {
    campo: 'Cargo',
    texto:
      'A função da pessoa no clube. Ela recebe as permissões dadas ao cargo; sem cargo, só vê o básico.',
  },
  setor: {
    campo: 'Setor',
    texto: 'A área em que a pessoa atua. As permissões do setor se somam às do cargo.',
  },
  chavePadrao: {
    campo: 'Chave padrão',
    texto: 'A que vai nas cobranças novas quando nenhuma outra é escolhida.',
  },
  relatorioDeExtrato: {
    campo: 'Extrato',
    texto: 'Cada entrada e cada saída realizada no período, com o saldo no início e no fim.',
  },
  relatorioDeBalancete: {
    campo: 'Balancete',
    texto: 'Os totais do período por categoria, e as saídas também por setor.',
  },
  relatorioDeInadimplencia: {
    campo: 'Inadimplência',
    texto: 'Quem está devendo hoje, quanto e há quantos dias.',
  },
  relatorioDeEventos: {
    campo: 'Eventos',
    texto: 'Os eventos do período, com o orçamento aprovado, o que foi gasto e as presenças.',
  },
  relatorioDePrestacao: {
    campo: 'Prestação de contas',
    texto: 'Os gastos que receberam dinheiro no período: quanto foi aprovado, enviado, gasto e devolvido.',
  },
  relatorioDeFluxo: {
    campo: 'Fluxo de caixa',
    texto: 'Mês a mês, o que as cobranças previam pelo vencimento e o que de fato entrou e saiu.',
  },
  relatorioDeMeusDados: {
    campo: 'Meus dados',
    texto:
      'Os seus dados pessoais, as suas cobranças e os seus eventos, em planilhas dentro de um arquivo ZIP.',
  },
} satisfies Record<string, Explicacao>

export type NomeDaExplicacao = keyof typeof EXPLICACOES

/** O que cada tipo de relatório traz. Um tipo que o site ainda não conhece fica sem explicação. */
export const EXPLICACAO_DO_RELATORIO: Partial<Record<string, NomeDaExplicacao>> = {
  EXTRATO: 'relatorioDeExtrato',
  BALANCETE: 'relatorioDeBalancete',
  INADIMPLENCIA: 'relatorioDeInadimplencia',
  EVENTOS: 'relatorioDeEventos',
  PRESTACAO_DE_CONTAS: 'relatorioDePrestacao',
  FLUXO_DE_CAIXA: 'relatorioDeFluxo',
  MEUS_DADOS: 'relatorioDeMeusDados',
}
