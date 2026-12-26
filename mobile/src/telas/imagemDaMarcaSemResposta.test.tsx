// A imagem escolhida é apagada depois do envio, com sucesso ou não. Se a conexão cai, tentar de novo é escolher
// outra vez, o que é outro envio: a tela não pode prometer que ele não se repete.
import { fireEvent, screen } from '@testing-library/react-native'

import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  documentPickerEstado,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import { abrirMarca, apiDaMarca, ENVIAR_ATIVO } from '@/test/marcaGestaoFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-document-picker', () => jest.requireActual('@/test/comprovantesFalsos').documentPickerFalso)
jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

// O falso da API espiona o FormData para ler o multipart: sem restaurar, o espião chamaria a si mesmo.
afterEach(() => {
  jest.restoreAllMocks()
})

it('a queda no envio da imagem pede para escolhê-la de novo, sem prometer que não se repete', async () => {
  const uri = 'file:///cache/DocumentPicker/novo.png'
  arquivosEnvioEstado.gravados.set(uri, new Uint8Array([0x89, 0x50]))
  documentPickerEstado.resultado = {
    canceled: false,
    assets: [{ uri, name: 'novo.png', mimeType: 'image/png' }],
  }
  await abrirMarca(
    apiDaMarca({
      [ENVIAR_ATIVO]: () => {
        throw new TypeError('Network request failed')
      },
    }),
  )
  await screen.findByTestId('slot-escudo')

  await fireEvent.press(screen.getByRole('button', { name: 'Enviar Escudo' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'O servidor não respondeu. Escolha a imagem de novo para enviá-la.',
  )
  expect(screen.queryByText(/não se repete/)).toBeNull()
  expect([...arquivosEnvioEstado.gravados.keys()]).toEqual([])
})
