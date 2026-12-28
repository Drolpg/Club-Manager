import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Image } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  documentPickerEstado,
  documentPickerFalso,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import {
  abrirMarca,
  apiDaMarca,
  ativoEnviado,
  ENVIAR_ATIVO,
  HISTORICO_DA_MARCA,
  idDoAtivo,
  MARCA,
  marcaVigente,
  SALVAR_MARCA,
  urlDoAtivo,
} from '@/test/marcaGestaoFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import { quantos } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)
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
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

// O falso da API espiona o FormData para ler o multipart: sem restaurar, o espião chamaria a si mesmo.
afterEach(() => {
  jest.restoreAllMocks()
})

const SLOTS = [
  ['escudo', 'Escudo', 'PNG ou WebP até 2 MB (2048×2048 px)'],
  ['simbolo_secundario', 'Símbolo secundário', 'PNG ou WebP até 2 MB (2048×2048 px)'],
  ['inicio', 'Ícone Início', 'PNG ou WebP até 512 KB (512×512 px)'],
  ['aprovacoes', 'Ícone Aprovações', 'PNG ou WebP até 512 KB (512×512 px)'],
  ['financeiro', 'Ícone Financeiro', 'PNG ou WebP até 512 KB (512×512 px)'],
  ['eventos', 'Ícone Eventos', 'PNG ou WebP até 512 KB (512×512 px)'],
  ['comunicacao', 'Ícone Comunicação', 'PNG ou WebP até 512 KB (512×512 px)'],
  ['relatorios', 'Ícone Relatórios', 'PNG ou WebP até 512 KB (512×512 px)'],
] as const

const VIGENTE = marcaVigente({
  escudo_url: urlDoAtivo(1),
  simbolo_secundario_url: 'https://fora.example/simbolo.png',
  icones: { inicio: urlDoAtivo(2), aprovacoes: '//fora.example/icone.png' },
})

const slot = (chave: string) => within(screen.getByTestId(`slot-${chave}`))
const imagemDe = (chave: string) => slot(chave).queryByRole('image')

function escolher(nome = 'novo.png') {
  const uri = `file:///cache/DocumentPicker/${nome}`
  arquivosEnvioEstado.gravados.set(uri, new Uint8Array([0x89, 0x50]))
  documentPickerEstado.resultado = {
    canceled: false,
    assets: [{ uri, name: nome, mimeType: 'image/png' }],
  }
}

const noCache = () => [...arquivosEnvioEstado.gravados.keys()]

async function abrir(api = apiDaMarca({}, VIGENTE)) {
  await abrirMarca(api)
  await screen.findByTestId('slot-escudo')
  return api
}

const enviar = (rotulo: string) => fireEvent.press(screen.getByRole('button', { name: `Enviar ${rotulo}` }))
const salvar = () => fireEvent.press(screen.getByRole('button', { name: 'Salvar identidade' }))
const corpoSalvo = (api: ReturnType<typeof apiDaMarca>) =>
  api.pedidos.find((pedido) => pedido.rota === SALVAR_MARCA)?.corpo as Record<string, unknown>

describe('escudo, símbolo e ícones (RF-113, RF-114)', () => {
  it('lista os oito slots com os limites e a nota dos ícones', async () => {
    await abrir()
    expect(
      screen.getByRole('header', { name: 'Escudo, símbolo e ícones dos módulos' }),
    ).toBeOnTheScreen()
    expect(
      screen.getByText(
        'Aceita apenas PNG ou WebP validados no servidor; arquivos substituídos continuam ' +
          'preservados na auditoria. Os ícones dos módulos valem no site.',
      ),
    ).toBeOnTheScreen()
    for (const [chave, rotulo, limite] of SLOTS) {
      expect(slot(chave).getByText(rotulo)).toBeOnTheScreen()
      expect(slot(chave).getByText(limite)).toBeOnTheScreen()
      expect(slot(chave).getByRole('button', { name: `Enviar ${rotulo}` })).toBeEnabled()
    }
  })

  it('mostra miniatura só do que está vinculado e vem da própria API', async () => {
    await abrir()
    expect(imagemDe('escudo')?.props.source).toEqual({ uri: `http://localhost:8000${urlDoAtivo(1)}` })
    expect(imagemDe('inicio')?.props.source).toEqual({ uri: `http://localhost:8000${urlDoAtivo(2)}` })
    for (const chave of ['simbolo_secundario', 'aprovacoes', 'financeiro']) {
      expect(imagemDe(chave)).toBeNull()
    }
    expect(screen.queryByRole('button', { name: 'Remover Ícone Financeiro' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Remover Escudo' })).toBeOnTheScreen()
  })

  it('a miniatura que não carregou é tentada de novo', async () => {
    const buscar = jest.spyOn(Image, 'prefetch').mockResolvedValue(true)
    await abrir()
    const icone = { uri: `http://localhost:8000${urlDoAtivo(2)}` }
    await fireEvent(imagemDe('inicio')!, 'error', { nativeEvent: { error: 'falhou' } })
    expect(imagemDe('inicio')).toBeNull()
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000)
    })
    expect(buscar).toHaveBeenCalledWith(icone.uri)
    expect(imagemDe('inicio')?.props.source).toEqual(icone)
  })

  it('sem escudo definido, mostra o escudo padrão do app', async () => {
    await abrir(apiDaMarca({}, marcaVigente({ escudo_url: null })))
    expect(imagemDe('escudo')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Remover Escudo' })).toBeNull()
  })

  it('cancelar o seletor não envia nem mostra erro', async () => {
    const api = await abrir()
    await enviar('Escudo')
    await waitFor(() => expect(documentPickerFalso.getDocumentAsync).toHaveBeenCalled())
    expect(quantos(api, ENVIAR_ATIVO)).toBe(0)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('envia em multipart, apaga o temporário e indica o envio pendente, sem prévia', async () => {
    const api = await abrir(apiDaMarca({ [ENVIAR_ATIVO]: ativoEnviado(9) }, VIGENTE))
    escolher()
    await enviar('Escudo')

    expect(
      await screen.findByText('Escudo enviado. Toque em "Salvar identidade" para vincular.'),
    ).toBeOnTheScreen()
    const pedido = api.pedidos.find((p) => p.rota === ENVIAR_ATIVO)
    expect(pedido?.camposMultipart).toMatchObject({
      tipo: 'ESCUDO',
      arquivo: { name: 'novo.png', type: 'image/png' },
    })
    expect(noCache()).toEqual([])
    expect(
      slot('escudo').getByText('Enviado (128×96 px) — salve a identidade para aplicar.'),
    ).toBeOnTheScreen()
    expect(imagemDe('escudo')).toBeNull()
    expect(quantos(api, SALVAR_MARCA)).toBe(0)
  })

  it('na recusa da API, mostra o erro do arquivo e apaga o temporário', async () => {
    await abrir(
      apiDaMarca(
        {
          [ENVIAR_ATIVO]: erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
            arquivo: ['A imagem passa de 512×512 px.'],
          }),
        },
        VIGENTE,
      ),
    )
    escolher()
    await enviar('Ícone Início')
    expect(await screen.findByText('A imagem passa de 512×512 px.')).toBeOnTheScreen()
    expect(noCache()).toEqual([])
    expect(imagemDe('inicio')).toBeOnTheScreen()
  })

  it('a recusa de um envio sai da tela quando a pessoa passa a outra ação', async () => {
    await abrir(
      apiDaMarca({ [ENVIAR_ATIVO]: erroDaApi(415, 'INVALID_ATTACHMENT', 'Formato recusado.') }, VIGENTE),
    )
    escolher()
    await enviar('Escudo')
    const recusa = await screen.findByRole('alert')
    expect(recusa).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Remover Ícone Início' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Ícone Início marcado para remoção ao salvar.')
  })

  it('enviar um ativo consulta de novo o histórico aberto', async () => {
    const api = await abrir(
      apiDaMarca(
        { [ENVIAR_ATIVO]: ativoEnviado(9), [HISTORICO_DA_MARCA]: () => json(200, []) },
        VIGENTE,
      ),
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }))
    await screen.findByText('Nenhuma alteração registrada ainda.')
    escolher()
    await enviar('Escudo')
    await waitFor(() => expect(quantos(api, HISTORICO_DA_MARCA)).toBe(2))
  })

  it('sem conseguir preparar o arquivo, avisa e não envia', async () => {
    const api = await abrir()
    escolher()
    jest
      .spyOn(
        jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso.File.prototype,
        'copy',
      )
      .mockRejectedValueOnce(new Error('sem espaço'))
    await enviar('Escudo')
    expect(await screen.findByText('Não foi possível preparar o arquivo escolhido.')).toBeOnTheScreen()
    expect(quantos(api, ENVIAR_ATIVO)).toBe(0)
  })

  it('"Remover" marca em memória e tira a miniatura', async () => {
    const api = await abrir()
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Ícone Início' }))
    expect(screen.getByText('Ícone Início marcado para remoção ao salvar.')).toBeOnTheScreen()
    expect(slot('inicio').getByText('Marcado para remoção ao salvar.')).toBeOnTheScreen()
    expect(imagemDe('inicio')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Remover Ícone Início' })).toBeNull()
    expect(quantos(api, SALVAR_MARCA)).toBe(0)
  })

  it('salvar envia os pendentes e as remoções, e troca o escudo pela URL nova', async () => {
    const salva = marcaVigente({ escudo_url: urlDoAtivo(9), icones: {} })
    const api = await abrir(apiDaMarca({ [ENVIAR_ATIVO]: ativoEnviado(9) }, VIGENTE))
    // Depois de salvar, a leitura pública também passa a devolver a marca nova.
    api.rotas[SALVAR_MARCA] = () => {
      api.rotas[MARCA] = () => json(200, salva)
      return json(200, salva)
    }
    escolher()
    await enviar('Escudo')
    await screen.findByText(/^Escudo enviado/)
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Ícone Início' }))
    await salvar()

    expect(await screen.findByText('Identidade salva com sucesso.')).toBeOnTheScreen()
    expect(corpoSalvo(api)).toMatchObject({ escudo_id: idDoAtivo(9), icones: { inicio: null } })
    expect(corpoSalvo(api)).not.toHaveProperty('simbolo_secundario_id')
    await waitFor(() =>
      expect(imagemDe('escudo')?.props.source).toEqual({ uri: `http://localhost:8000${urlDoAtivo(9)}` }),
    )
    expect(screen.queryByText(/salve a identidade para aplicar/)).toBeNull()
  })

  it('o ícone enviado e o símbolo removido vão no pedido', async () => {
    const api = await abrir(
      apiDaMarca(
        { [ENVIAR_ATIVO]: ativoEnviado(7, 'ICONE_EVENTOS'), [SALVAR_MARCA]: () => json(200, VIGENTE) },
        VIGENTE,
      ),
    )
    escolher()
    await enviar('Ícone Eventos')
    await screen.findByText(/^Ícone Eventos enviado/)
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Símbolo secundário' }))
    await salvar()
    await screen.findByText('Identidade salva com sucesso.')
    expect(api.pedidos.find((p) => p.rota === ENVIAR_ATIVO)?.camposMultipart).toMatchObject({
      tipo: 'ICONE_EVENTOS',
    })
    expect(corpoSalvo(api)).toMatchObject({
      simbolo_secundario_id: null,
      icones: { eventos: idDoAtivo(7) },
    })
    expect(corpoSalvo(api)).not.toHaveProperty('escudo_id')
  })
})
