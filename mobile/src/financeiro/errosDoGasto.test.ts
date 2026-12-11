import { ErroDaApi } from '@/api/erros'

import { errosDosItens } from './errosDoGasto'

const LIMITE = 'Certifique-se de que este campo não tenha mais de 160 caracteres.'

function invalido(detalhes: unknown) {
  return new ErroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', detalhes)
}

describe('erros dos itens do gasto (RF-073, RNF-16)', () => {
  it('a lista plana do módulo dono vai abaixo da lista de itens', () => {
    expect(errosDosItens(invalido({ itens: ['Informe ao menos um item de gasto.'] }))).toEqual({
      lista: ['Informe ao menos um item de gasto.'],
      porItem: {},
    })
  })

  it('os erros de formato vêm por posição, com o texto de cada campo do item', () => {
    const erro = invalido({
      itens: {
        '1': {
          descricao: [{ message: LIMITE, code: 'max_length' }],
          valor: [{ message: 'Um número válido é necessário.', code: 'invalid' }],
        },
        '2': { valor: [{ message: 'Certifique-se de que não haja mais de 2 casas decimais.', code: 'y' }] },
      },
    })

    expect(errosDosItens(erro)).toEqual({
      lista: [],
      porItem: {
        1: {
          descricao: [LIMITE],
          valor: ['Um número válido é necessário.'],
        },
        2: { valor: ['Certifique-se de que não haja mais de 2 casas decimais.'] },
      },
    })
  })

  it('forma desconhecida vira o texto geral, nunca um objeto', () => {
    const itens = { nao_numerico: { valor: ['x'] }, '0': 'texto solto' }
    const resultado = errosDosItens(invalido({ itens }))

    expect(resultado.lista).toEqual(['Confira os itens.'])
    expect(JSON.stringify(resultado)).not.toContain('[object')
  })

  it('sem erro de itens, ou com outro erro, não há nada a mostrar', () => {
    expect(errosDosItens(invalido({ descricao: ['Informe a descrição do gasto.'] }))).toEqual({
      lista: [],
      porItem: {},
    })
    const outroCodigo = new ErroDaApi(422, 'APROVADOR_NAO_INDICADO', 'x')
    expect(errosDosItens(outroCodigo)).toEqual({ lista: [], porItem: {} })
    expect(errosDosItens(new Error('rede'))).toEqual({ lista: [], porItem: {} })
    expect(errosDosItens(null)).toEqual({ lista: [], porItem: {} })
  })
})
