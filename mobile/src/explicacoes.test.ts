// As explicações dos campos: curtas, sem código e sem as palavras que o clube não usa.
import { TEXTOS } from '@/textos'

const { explicacoes } = TEXTOS
const TODAS = [...Object.values(explicacoes.campos), ...Object.values(explicacoes.relatorios)]

it('a pergunta leva o nome do campo', () => {
  expect(explicacoes.oQueE('Saldo livre')).toBe('O que é Saldo livre?')
})

it.each(TODAS.map(({ campo, texto }) => [campo, texto]))('%s: curta e sem código', (campo, texto) => {
  expect(campo).toMatch(/^[A-ZÀ-Ú]/)
  expect(texto).toMatch(/^[A-ZÀ-Ú].*\.$/)
  expect(texto.split(/\.(?:\s|$)/).filter(Boolean).length).toBeLessThanOrEqual(2)
  expect(texto).not.toMatch(/[A-Z]{2,}_|_[a-z]|\bRF-|\bRN-|rejeitar o pedido|dashboard/i)
})

it('cada relatório da API tem a sua', () => {
  expect(Object.keys(explicacoes.relatorios).sort()).toEqual([
    'BALANCETE',
    'EVENTOS',
    'EXTRATO',
    'FLUXO_DE_CAIXA',
    'INADIMPLENCIA',
    'MEUS_DADOS',
    'PRESTACAO_DE_CONTAS',
  ])
})

it('os textos de dinheiro dizem a regra da API', () => {
  const { campos } = explicacoes
  expect(campos.saldoLivre.texto).toBe('O que dá para gastar hoje: o acumulado menos o comprometido.')
  expect(campos.inadimplencia.texto).toBe(
    'Cobranças vencidas e ainda não pagas. As que a pessoa questionou ficam de fora até a decisão.',
  )
  expect(campos.contestar.texto).toContain('Recusar encerra o pedido')
})
