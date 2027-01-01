// "Criar" é igual em todas as telas de gestão: fica ativo com o campo vazio, e a API diz no campo o que falta.
import { fireEvent, screen } from '@testing-library/react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { abrirCatalogo, apiDosCatalogos, CRIAR_MOTIVO, rotaDeCriarCategoria } from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { abrirItens, apiDasPermissoes, rotaDeCriarItem } from '@/test/permissoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import { quantos } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

const falta = (campo: string) => `Falta preencher: ${campo}.`

const recusa = (campos: string[]) =>
  erroDaApi(
    400,
    'VALIDATION_ERROR',
    'Os dados enviados são inválidos.',
    Object.fromEntries(campos.map((campo) => [campo, [falta(campo)]])),
  )

function catalogo(rota: Parameters<typeof abrirCatalogo>[1], titulo: string, criar: string, campos: string[]) {
  return async () => {
    const api = apiDosCatalogos({ [criar]: recusa(campos) })
    await abrirCatalogo(api, rota, titulo)
    return { api, criar, campos }
  }
}

function itens(tipo: 'cargos' | 'setores') {
  return async () => {
    const criar = rotaDeCriarItem(tipo)
    const campos = ['nome']
    const api = apiDasPermissoes(undefined, { [criar]: recusa(campos) })
    await abrirItens(api, tipo)
    return { api, criar, campos }
  }
}

it.each([
  ['Cargos', itens('cargos')],
  ['Setores', itens('setores')],
  ['Motivos', catalogo('/motivos', 'Motivos de decisão', CRIAR_MOTIVO, ['tipo_de_decisao', 'texto'])],
  [
    'Categorias financeiras',
    catalogo('/categorias-financeiras', 'Categorias financeiras', rotaDeCriarCategoria('financeiro'), ['nome']),
  ],
  [
    'Categorias de evento',
    catalogo('/categorias-de-evento', 'Categorias de evento', rotaDeCriarCategoria('eventos'), ['nome']),
  ],
  [
    'Categorias de documento',
    catalogo('/categorias-de-documento', 'Categorias de documento', rotaDeCriarCategoria('comunicacao'), [
      'nome',
    ]),
  ],
])('%s: o botão está ativo, e o que falta aparece em cada campo', async (_tela, abrir) => {
  const { api, criar, campos } = await abrir()
  const botao = await screen.findByRole('button', { name: /^Criar( categoria)?$/ })
  expect(botao).not.toBeDisabled()

  await fireEvent.press(botao)

  for (const campo of campos) expect(await screen.findByText(falta(campo))).toBeOnTheScreen()
  expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
  expect(quantos(api, criar)).toBe(1)
})
