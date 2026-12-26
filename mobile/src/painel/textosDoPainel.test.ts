import { TEXTOS } from '@/textos'

const painel = TEXTOS.painel

describe('textos do painel (RF-168, RNF-21)', () => {
  it('mês: números, contagem com o singular de um e atalho', () => {
    expect([painel.entradas, painel.saidas, painel.resultado]).toEqual(['Entradas', 'Saídas', 'Resultado'])
    expect(painel.saldoAcumulado).toBe('Saldo acumulado')
    expect(painel.aReceberNoMes).toBe('A receber no mês')
    expect(painel.cobrancas(1)).toBe('1 cobrança')
    expect(painel.cobrancas(3)).toBe('3 cobranças')
    expect(painel.cobrancas(0)).toBe('0 cobranças')
    expect(painel.verLancamentos).toBe('Ver os lançamentos do mês')
    expect(painel.graficoDoMes).toBe('Entradas e saídas do mês')
  })

  it('hoje: pendências, com o singular de um', () => {
    expect(painel.hoje('19/12/2026')).toBe('Hoje, 19/12/2026')
    expect(painel.saldoLivre).toBe('Saldo livre hoje')
    expect([painel.acumulado, painel.menosComprometido]).toEqual(['Acumulado', 'Menos comprometido'])
    expect(painel.comprometido).toBe('Comprometido')
    expect(painel.parteDoSaldo('Acumulado', 'R$ 1,00')).toBe('Acumulado: R$ 1,00')
    expect(painel.esperandoValidacao).toBe('Esperando validação')
    expect(painel.pagamentosEEntradas(1, 'R$ 1,00', 1, 'R$ 2,00')).toBe(
      '1 pagamento R$ 1,00 · 1 entrada R$ 2,00',
    )
    expect(painel.pagamentosEEntradas(2, 'R$ 1,00', 0, 'R$ 0,00')).toBe(
      '2 pagamentos R$ 1,00 · 0 entradas R$ 0,00',
    )
    expect([painel.fila, painel.toqueParaDecidir]).toEqual(['Na sua fila', 'toque para decidir'])
    expect(painel.naSuaFila(4)).toBe('4 na sua fila')
    expect(painel.emAnalise([{ nome: 'Gasto', quantidade: 2 }])).toBe('Gasto 2 em análise')
    expect(painel.prestacoes).toBe('Prestações de contas')
    expect(painel.aguardandoPrestacao(3)).toBe('3 aguardando')
    expect(painel.atrasoEConferencia(1, 2)).toBe('1 em atraso, 2 em conferência')
    expect(painel.inadimplencia).toBe('Inadimplência')
    expect(painel.inadimplentes(1, 1)).toBe('1 cobrança de 1 devedor')
    expect(painel.inadimplentes(2, 3)).toBe('2 cobranças de 3 devedores')
  })

  it('eventos, comunicados e minhas cobranças', () => {
    expect(painel.proximosEventos).toBe('Próximos eventos')
    expect(painel.eventoEm('01/01/2027', '19:30', 'Festa')).toBe('01/01/2027 19:30 · Festa')
    expect(painel.nenhumProximoEvento).toBe('Nenhum evento publicado pela frente.')
    expect(painel.verEventos).toBe('Ver eventos')
    expect(painel.ultimosComunicados).toBe('Últimos comunicados')
    expect(painel.comunicadoEm('01/01/2027', '08:00', false)).toBe('01/01/2027 08:00')
    expect(painel.comunicadoEm('01/01/2027', '08:00', true)).toBe('01/01/2027 08:00 · Fixado')
    expect(painel.nenhumComunicado).toBe('Nenhum comunicado publicado.')
    expect(painel.verFeed).toBe('Ver feed')
    expect(painel.minhasCobrancas).toBe('Minhas cobranças')
    expect(painel.resumoDasCobrancas(2, 'R$ 1,00', 1, 'R$ 2,00', 0)).toBe(
      '2 em aberto (R$ 1,00), 1 atrasada (R$ 2,00) e 0 em validação.',
    )
    expect(painel.resumoDasCobrancas(0, 'R$ 0,00', 3, 'R$ 2,00', 1)).toBe(
      '0 em aberto (R$ 0,00), 3 atrasadas (R$ 2,00) e 1 em validação.',
    )
    expect(painel.proximaCobranca('Mensalidade', 'R$ 3,00', '10/01/2027')).toBe(
      'Próxima: Mensalidade, R$ 3,00, vence em 10/01/2027.',
    )
    expect(painel.verMinhasCobrancas).toBe('Ver minhas cobranças')
  })

  it('painel básico e estados', () => {
    expect(painel.classificacaoPendente).toBe(
      'Seu cadastro está concluído e aguarda a classificação pelo administrador do clube.',
    )
    expect(painel.naoLidas(0)).toBe('Você não tem notificações não lidas.')
    expect(painel.naoLidas(1)).toBe('Você tem 1 notificação não lida.')
    expect(painel.naoLidas(5)).toBe('Você tem 5 notificações não lidas.')
    expect(painel.abrirNotificacoes).toBe('Abrir notificações')
    expect(painel.erroAoCarregar('Falhou.')).toBe('Não foi possível carregar o painel: Falhou.')
    expect(painel.semPainelSemRede).toBe('O painel aparece quando a conexão voltar.')
  })
})
