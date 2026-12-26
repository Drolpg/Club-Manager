import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  abrirCatalogo,
  apiDosCatalogos,
  CADASTRAR_CHAVE_PIX,
  chavePix,
  CHAVES_PIX,
  idDoCatalogo,
  listaDe,
  rotaDaChavePix,
} from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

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

afterEach(() => {
  jest.restoreAllMocks()
})

// RN-031: a API recusa a chave Pix que já existe. A tela orienta, guarda o que foi digitado e busca a lista
// de novo, porque a chave pode ter sido gravada por um envio que ficou sem resposta.
const TEXTO =
  'Esta chave Pix já está cadastrada. Veja na lista: se estiver ativa, marque-a como padrão para usá-la; ' +
  'se estiver inativa, reative-a.'
const RECUSA = erroDaApi(409, 'CHAVE_PIX_JA_CADASTRADA', 'da API')
const ID = idDoCatalogo(1)
const JA_EXISTE = chavePix(2, { chave: 'repetida@clube.example' })

async function tocarEConfirmar(nome: string) {
  const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
  await fireEvent.press(screen.getByRole('button', { name: nome }))
  await act(async () => alerta.mock.calls.at(-1)?.[2]?.[1]?.onPress?.())
}

describe('chave Pix que já está cadastrada', () => {
  it('no cadastro, orienta, guarda o que foi digitado e mostra a que existe', async () => {
    const api = apiDosCatalogos({ [CADASTRAR_CHAVE_PIX]: RECUSA })
    await abrirCatalogo(api, '/chaves-pix', 'Chaves Pix')
    await screen.findByText('Nenhuma chave Pix cadastrada.')
    await fireEvent.changeText(screen.getByLabelText('Chave'), 'repetida@clube.example')
    await fireEvent.changeText(screen.getByLabelText('Nome do recebedor'), 'Clube Exemplo')
    await fireEvent.changeText(screen.getByLabelText('Cidade'), 'Curitiba')
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Definir como chave padrão' }))
    api.rotas[CHAVES_PIX] = listaDe(JA_EXISTE)
    await tocarEConfirmar('Cadastrar chave Pix')

    expect(await screen.findByText(TEXTO)).toBeOnTheScreen()
    expect(await screen.findByText(/E-mail: repetida@clube\.example/)).toBeOnTheScreen()
    expect(screen.getByLabelText('Chave').props.value).toBe('repetida@clube.example')
    expect(screen.getByLabelText('Nome do recebedor').props.value).toBe('Clube Exemplo')
    expect(screen.getByLabelText('Cidade').props.value).toBe('Curitiba')
    expect(screen.getByRole('checkbox', { name: 'Definir como chave padrão' })).toBeChecked()
  })

  it('na edição, o formulário continua aberto com o que foi digitado', async () => {
    const api = apiDosCatalogos({
      [CHAVES_PIX]: listaDe(chavePix(1)),
      [rotaDaChavePix(ID, 'editar')]: RECUSA,
    })
    await abrirCatalogo(api, '/chaves-pix', 'Chaves Pix')
    await screen.findByText(/pix1@clube/)
    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }))
    const campo = () => within(screen.getByTestId(`chave-pix-${ID}`)).getByLabelText('Chave')
    await fireEvent.changeText(campo(), 'repetida@clube.example')
    api.rotas[CHAVES_PIX] = listaDe(chavePix(1), JA_EXISTE)
    await tocarEConfirmar('Salvar chave')

    expect(await screen.findByText(TEXTO)).toBeOnTheScreen()
    await waitFor(() => expect(screen.getByTestId(`chave-pix-${idDoCatalogo(2)}`)).toBeOnTheScreen())
    expect(campo().props.value).toBe('repetida@clube.example')
  })
})
