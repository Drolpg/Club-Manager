import { aplicarMascara, situacaoDoTexto, type TipoDeMascara } from './mascara'

const ANO = 2026

/** Digita uma tecla por vez, no fim do campo. */
function digitar(tipo: TipoDeMascara, teclas: string) {
  return [...teclas].reduce(
    (texto, tecla) => aplicarMascara(tipo, texto, texto + tecla, texto.length + 1, ANO).texto,
    '',
  )
}

const colar = (tipo: TipoDeMascara, texto: string, antes = '') =>
  aplicarMascara(tipo, antes, texto, texto.length, ANO)

describe('digitar só algarismos', () => {
  it.each<[TipoDeMascara, string, string]>([
    ['dia', '2', '2'],
    ['dia', '26', '26'],
    ['dia', '261', '26/1'],
    ['dia', '26122', '26/12/2'],
    ['dia', '26122026', '26/12/2026'],
    ['dia', '261220269', '26/12/2026'],
    ['mes', '122', '12/2'],
    ['mes', '122026', '12/2026'],
    ['hora', '1930', '19:30'],
  ])('%s: %s vira %s', (tipo, teclas, esperado) => {
    expect(digitar(tipo, teclas)).toBe(esperado)
  })

  it('a barra de um teclado físico completa o dia e o mês de um algarismo', () => {
    expect(digitar('dia', '5/1/2026')).toBe('05/01/2026')
    expect(digitar('mes', '3/2026')).toBe('03/2026')
    expect(digitar('hora', '9:30')).toBe('09:30')
    expect(digitar('dia', '26/12/2026')).toBe('26/12/2026')
  })

  it('duas teclas que chegam juntas valem como duas teclas', () => {
    expect(aplicarMascara('dia', '26/1', '2612', 4, ANO)).toEqual({ texto: '26/12', cursor: 5 })
  })
})

describe('apagar e corrigir no meio', () => {
  it('apagar do fim tira a barra junto', () => {
    expect(aplicarMascara('dia', '26/1', '26/', 3, ANO)).toEqual({ texto: '26', cursor: 2 })
  })

  it('apagar sobre a barra só passa por ela, sem prender o cursor', () => {
    expect(aplicarMascara('dia', '26/12/2026', '2612/2026', 2, ANO)).toEqual({
      texto: '26/12/2026',
      cursor: 2,
    })
  })

  it('trocar o mês: apaga um algarismo e digita outro no lugar', () => {
    const semUm = aplicarMascara('dia', '26/12/2026', '26/1/2026', 4, ANO)
    expect(semUm).toEqual({ texto: '26/12/026', cursor: 4 })
    expect(aplicarMascara('dia', semUm.texto, '26/112/026', 5, ANO)).toEqual({
      texto: '26/11/2026',
      cursor: 5,
    })
  })

  it('com o campo cheio, o algarismo digitado no meio toma o lugar do seguinte', () => {
    expect(aplicarMascara('dia', '26/12/2026', '26/012/2026', 4, ANO)).toEqual({
      texto: '26/02/2026',
      cursor: 4,
    })
  })

  it('sem saber o cursor, encontra o ponto da mudança pelo texto', () => {
    expect(aplicarMascara('dia', '26/12/2026', '26/1/2026', undefined, ANO).cursor).toBe(4)
    expect(aplicarMascara('dia', '26/12/2026', '', undefined, ANO)).toEqual({ texto: '', cursor: 0 })
  })
})

describe('colar', () => {
  it.each<[TipoDeMascara, string, string]>([
    ['dia', '2026-12-26', '26/12/2026'],
    ['dia', '2026-12-26T10:00:00', '26/12/2026'],
    ['dia', '26/12/26', '26/12/2026'],
    ['dia', '26122026', '26/12/2026'],
    ['dia', '20261226', '26/12/2026'],
    ['dia', ' 5/1/2026 ', '05/01/2026'],
    ['dia', '26.12.2026', '26/12/2026'],
    ['mes', '2026-12', '12/2026'],
    ['mes', '3/2026', '03/2026'],
    ['mes', '122026', '12/2026'],
    ['mes', '202612', '12/2026'],
    ['hora', '19h30', '19:30'],
    ['hora', '9:30', '09:30'],
  ])('%s: "%s" vira %s', (tipo, colado, esperado) => {
    expect(colar(tipo, colado)).toEqual({ texto: esperado, cursor: esperado.length })
  })

  it.each<[TipoDeMascara, string]>([
    ['dia', '12/2026'],
    ['dia', 'amanhã'],
    ['dia', '26/12/99'],
    ['dia', '261220261'],
    ['mes', '2026-12-26'],
    ['mes', 'novembro'],
    ['hora', '19:30:15'],
  ])('%s: recusa "%s" e mantém o que havia', (tipo, colado) => {
    expect(colar(tipo, colado, '08')).toEqual({ texto: '08', cursor: 2, recusado: true })
  })

  it('por cima de outra data, vale a colada', () => {
    expect(colar('dia', '2026-12-26', '05/12/2026').texto).toBe('26/12/2026')
    expect(colar('dia', '26/1/2027', '26/12/2026').texto).toBe('26/01/2027')
  })

  it('depois de um texto, vale só a colada; se couberem duas datas, recusa', () => {
    expect(colar('dia', '26/12/202601/01/2027', '26/12/2026').texto).toBe('01/01/2027')
    // "5/12/2026" colado depois do "2" também se lê "25/12/2026".
    expect(colar('dia', '25/12/2026', '2').recusado).toBe(true)
    // Por cima de "20/12/2026", "2027-12-26" também se lê "27-12-26".
    expect(colar('dia', '2027-12-26', '20/12/2026').recusado).toBe(true)
  })
})

describe('situação do que está no campo', () => {
  it.each<[TipoDeMascara, string, string]>([
    ['dia', '', 'vazio'],
    ['dia', '26/12', 'incompleto'],
    ['dia', '26/12/2026', 'certo'],
    ['dia', '29/02/2028', 'certo'],
    ['dia', '29/02/2027', 'invalido'],
    ['dia', '31/04/2026', 'invalido'],
    ['dia', '26/12/0202', 'invalido'],
    ['mes', '13/2026', 'invalido'],
    ['mes', '12/2026', 'certo'],
    ['hora', '23:59', 'certo'],
    ['hora', '24:00', 'invalido'],
  ])('%s "%s": %s', (tipo, texto, esperado) => {
    expect(situacaoDoTexto(tipo, texto)).toBe(esperado)
  })
})
