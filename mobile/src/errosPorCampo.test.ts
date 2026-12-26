// Recusas com código próprio que também dizem o campo. Só a lista de textos é motivo de campo: outros códigos
// levam em `details` dados que não são campos do formulário.
import { ErroDaApi } from '@/api/erros'

import { errosPorCampo } from './textos'

it('lê o campo de uma recusa com código próprio', () => {
  const texto = 'A data não pode estar no futuro.'
  const erro = new ErroDaApi(422, 'DATA_FUTURA', texto, { data_pagamento: [texto] })
  expect(errosPorCampo(erro)).toEqual({ data_pagamento: [texto] })
})

it.each([
  ['CARGO_EM_USO', { usuarios: 3 }],
  ['SETOR_EM_USO', { usuarios: 1 }],
  ['RELATORIO_NAO_DISPONIVEL', { situacao: 'EXPIRADO' }],
  ['DATA_FUTURA', null],
  ['OUTRO_CODIGO', { itens: [] }],
  ['OUTRO_CODIGO', { itens: [{ id: 'abc' }] }],
])('%s com %j não vira erro de campo', (codigo, detalhes) => {
  expect(errosPorCampo(new ErroDaApi(422, codigo, 'x', detalhes))).toEqual({})
})
