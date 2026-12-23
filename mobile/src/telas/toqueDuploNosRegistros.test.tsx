// Dois toques antes do redesenho criam um registro só: evento, comunicado, documento e ata não podem ser
// apagados depois.
import { act, fireEvent, screen } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { documentPickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { acoesDoFeed, apiDoFeed, detalheDoComunicado, PUBLICAR } from '@/test/comunicadosFalsos'
import {
  apiDeDocumentos,
  detalheDoDocumento,
  ENVIAR_DOCUMENTO,
  ID_DA_CATEGORIA_INSTITUCIONAL,
  REGISTRAR_ATA,
} from '@/test/documentosFalsos'
import {
  apiDeEventos,
  detalheDoEvento,
  ID_DA_FESTA,
  PROPOR,
  REFERENCIAS_DO_EVENTO,
  referenciasDoEvento,
} from '@/test/eventosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 12, 10, 0) }))
jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock('expo-document-picker', () => jest.requireActual('@/test/comprovantesFalsos').documentPickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

const PDF = { uri: 'file:///tmp/regimento.pdf', name: 'regimento.pdf', mimeType: 'application/pdf' }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  documentPickerEstado.resultado = { canceled: false, assets: [PDF] }
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Falsa = { pedidos: { rota: string }[] }

const contar = (falsa: Falsa, rota: string) => falsa.pedidos.filter((p) => p.rota === rota).length

// O renderRouter liga os temporizadores falsos: esperar é adiantá-los.
const esperar = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)))

/** Os dois toques saem antes de qualquer redesenho: o mesmo manipulador, chamado duas vezes seguidas. */
async function doisToques(testID: string) {
  const alvo = screen.getByTestId(testID)
  expect(alvo).toBeEnabled()
  // O Pressable expõe no teste a configuração do toque, com o `onPress` que o dedo chamaria.
  const responde = alvo.props.onStartShouldSetResponder as {
    testOnly_pressabilityConfig: () => { onPress: () => void }
  }
  const tocar = responde.testOnly_pressabilityConfig().onPress
  await act(async () => {
    tocar()
    tocar()
  })
  await esperar()
}

const escrever = (rotulo: string, texto: string) =>
  fireEvent.changeText(screen.getByLabelText(rotulo), texto)

describe('dois toques antes do redesenho', () => {
  it('propor evento: sai um pedido só', async () => {
    const falsa = apiDeEventos(['ver_eventos', 'propor_evento'], {
      [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
      [PROPOR]: () => json(201, detalheDoEvento()),
    })
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Propor evento' }))
    await screen.findByTestId('propor-evento')
    await fireEvent.changeText(screen.getByTestId('evento-campo-titulo'), 'Festa de fim de ano')
    await fireEvent.changeText(screen.getByTestId('evento-campo-descricao'), 'Na sede')
    await fireEvent.changeText(screen.getByTestId('evento-campo-data'), '20/12/2026')
    await fireEvent.changeText(screen.getByTestId('evento-campo-hora'), '19:30')
    await fireEvent.changeText(screen.getByTestId('evento-campo-local'), 'Sede')
    await fireEvent.press(screen.getByTestId(`evento-categoria-${ID_DA_FESTA}`))

    await doisToques('propor-evento-enviar')

    expect(contar(falsa, PROPOR)).toBe(1)
  })

  it('publicar comunicado: sai um pedido só', async () => {
    const falsa = apiDoFeed(acoesDoFeed('publicar_comunicado'), {
      [PUBLICAR]: () => json(201, detalheDoComunicado()),
    })
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    await fireEvent.press(await screen.findByTestId('feed-publicar'))
    await screen.findByTestId('publicar-comunicado')
    await escrever('Título', 'Reunião de janeiro')
    await escrever('Texto', 'Pauta.')

    await doisToques('comunicado-publicar')

    expect(contar(falsa, PUBLICAR)).toBe(1)
  })

  it('enviar documento: sai um pedido só', async () => {
    const falsa = apiDeDocumentos(['ver_documentos', 'enviar_documento'], {
      [ENVIAR_DOCUMENTO]: () => json(201, detalheDoDocumento()),
    })
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Enviar documento' }))
    await screen.findByTestId('enviar-documento')
    await escrever('Título', 'Estatuto do clube')
    await fireEvent.press(await screen.findByTestId(`documento-categoria-${ID_DA_CATEGORIA_INSTITUCIONAL}`))
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    await screen.findByText('Arquivo escolhido: regimento.pdf')

    await doisToques('documento-enviar')

    expect(contar(falsa, ENVIAR_DOCUMENTO)).toBe(1)
  })

  it('registrar ata: sai um pedido só', async () => {
    const falsa = apiDeDocumentos(['ver_documentos', 'registrar_ata'], {
      [REGISTRAR_ATA]: () => json(201, detalheDoDocumento({ tipo: 'ATA' })),
    })
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Registrar ata' }))
    await screen.findByTestId('registrar-ata')
    await escrever('Título', 'Ata da reunião de dezembro')
    await escrever('Data da reunião (dd/mm/aaaa)', '12/12/2026')
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    await screen.findByText('Arquivo escolhido: regimento.pdf')

    await doisToques('ata-registrar')

    expect(contar(falsa, REGISTRAR_ATA)).toBe(1)
  })
})
