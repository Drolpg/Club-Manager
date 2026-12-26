import { proximo, type EstadoDaSessao, type EventoDaSessao } from './estado'

describe('estados da sessão no aparelho', () => {
  it.each<[EstadoDaSessao, EventoDaSessao, EstadoDaSessao]>([
    ['INICIANDO', 'SEM_TOKEN', 'FORA'],
    ['INICIANDO', 'COM_TOKEN', 'CONFERINDO'],
    ['CONFERINDO', 'CONFIRMADA', 'DENTRO'],
    ['CONFERINDO', 'NAO_AUTENTICADO', 'FORA'],
    ['CONFERINDO', 'SEM_REDE', 'SEM_CONEXAO'],
    ['SEM_CONEXAO', 'TENTAR_DE_NOVO', 'CONFERINDO'],
    ['FORA', 'ENTROU', 'DENTRO'],
    ['DENTRO', 'SAIU', 'FORA'],
    ['DENTRO', 'NAO_AUTENTICADO', 'FORA'],
    ['DENTRO', 'SEM_REDE', 'DENTRO'],
    ['DENTRO', 'CONFIRMADA', 'DENTRO'],
  ])('%s com %s vai para %s', (estado, evento, esperado) => {
    expect(proximo(estado, evento)).toBe(esperado)
  })

  it.each<[EstadoDaSessao, EventoDaSessao]>([
    ['FORA', 'SAIU'],
    ['FORA', 'NAO_AUTENTICADO'],
    ['SEM_CONEXAO', 'ENTROU'],
    ['INICIANDO', 'ENTROU'],
    ['CONFERINDO', 'SAIU'],
  ])('%s com %s continua no mesmo estado', (estado, evento) => {
    expect(proximo(estado, evento)).toBe(estado)
  })
})
