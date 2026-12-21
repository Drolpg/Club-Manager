import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { QueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { Alert, type AlertButton } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  documentPickerEstado,
  limparComprovantesFalsos,
  sistemaDeArquivosComEnviosFalso,
} from '@/test/comprovantesFalsos'
import {
  ACOES_DA_MARCA,
  apiDaMarca,
  ativoEnviado,
  ENVIAR_ATIVO,
  HISTORICO_DA_MARCA,
  MARCA,
  marcaVigente,
  registroDaMarca,
  RESTAURAR_MARCA,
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

afterEach(() => {
  jest.restoreAllMocks()
})

const VIGENTE = marcaVigente({ escudo_url: urlDoAtivo(1) })
const SENSIVEL = /cma_|cache\/envios|novo\.png|Fim do patrocínio/

function escolher() {
  const uri = 'file:///cache/DocumentPicker/novo.png'
  arquivosEnvioEstado.gravados.set(uri, new Uint8Array([0x89]))
  documentPickerEstado.resultado = {
    canceled: false,
    assets: [{ uri, name: 'novo.png', mimeType: 'image/png' }],
  }
}

/** Os clientes de consulta que o app montar, para olhar o que continua em memória. */
function espiarCache() {
  const clientes: QueryClient[] = []
  const montar = QueryClient.prototype.mount
  jest.spyOn(QueryClient.prototype, 'mount').mockImplementation(function (this: QueryClient) {
    clientes.push(this)
    montar.call(this)
  })
  return () =>
    clientes.flatMap((cliente) =>
      cliente
        .getQueryCache()
        .getAll()
        .map((consulta) => String(consulta.queryKey[0])),
    )
}

async function abrir(api = apiDaMarca({}, VIGENTE)) {
  // Por "Mais", como a pessoa chega: é ele que pergunta as ações da marca.
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/mais'))
  await fireEvent.press(await screen.findByRole('button', { name: 'Marca' }))
  await screen.findByDisplayValue('#0A7D32')
  return api
}

const tocar = (nome: string) => fireEvent.press(screen.getByRole('button', { name: nome }))

async function confirmarCom(nome: string) {
  const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
  await tocar(nome)
  const botoes = alerta.mock.calls.at(-1)?.[2] as AlertButton[]
  await act(async () => botoes.at(-1)?.onPress?.())
}

describe('segurança da marca no app (RNF-07, RNF-17)', () => {
  it('a administração leva token e no-store, sem log nem gravação no aparelho', async () => {
    const saidas = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel).mockImplementation(() => undefined),
    )
    const api = apiDaMarca(
      {
        [SALVAR_MARCA]: () => json(200, VIGENTE),
        [ENVIAR_ATIVO]: ativoEnviado(9),
        [RESTAURAR_MARCA]: () => json(200, VIGENTE),
        [HISTORICO_DA_MARCA]: () => json(200, [registroDaMarca({ justificativa: 'Fim do patrocínio' })]),
      },
      VIGENTE,
    )
    const semCache: (string | null)[] = []
    const responder = api.fetch.getMockImplementation()!
    const daAdministracao = [ACOES_DA_MARCA, SALVAR_MARCA, ENVIAR_ATIVO, RESTAURAR_MARCA, HISTORICO_DA_MARCA]
    api.fetch.mockImplementation((pedido: Request) => {
      const rota = `${pedido.method} ${new URL(pedido.url).pathname}`
      if (daAdministracao.includes(rota)) semCache.push(pedido.headers.get('Cache-Control'))
      return responder(pedido)
    })
    await abrir(api)

    await tocar('Salvar identidade')
    await screen.findByText('Identidade salva com sucesso.')
    escolher()
    await tocar('Enviar Escudo')
    await screen.findByText(/^Escudo enviado/)
    await confirmarCom('Restaurar padrão')
    await screen.findByText('Identidade restaurada para o padrão neutro.')
    await tocar('Ver histórico')
    await screen.findByText('Fim do patrocínio')

    for (const rota of daAdministracao) {
      expect(api.pedidos.find((p) => p.rota === rota)?.autorizacao).toBe('Bearer cma_guardado')
    }
    expect(new Set(semCache)).toEqual(new Set(['no-store']))
    expect([...guardado.entries()].filter(([chave]) => chave !== 'cm.token').join(' ')).not.toMatch(SENSIVEL)
    expect(saidas.flatMap((saida) => saida.mock.calls.flat()).join(' ')).not.toMatch(SENSIVEL)
  })

  it('um 403 na escrita mostra a mensagem e reconsulta só as ações da marca', async () => {
    const api = await abrir(
      apiDaMarca({ [SALVAR_MARCA]: erroDaApi(403, 'PERMISSION_DENIED', 'da API') }, VIGENTE),
    )
    const [acoes, publica, todos] = [quantos(api, ACOES_DA_MARCA), quantos(api, MARCA), api.pedidos.length]

    await tocar('Salvar identidade')

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DA_MARCA)).toBe(acoes + 1))
    expect(quantos(api, MARCA)).toBe(publica)
    // O pedido recusado e a nova consulta das ações, e mais nada.
    expect(api.pedidos).toHaveLength(todos + 2)
  })

  it('um 403 no histórico também reconsulta as ações', async () => {
    const api = await abrir(
      apiDaMarca({ [HISTORICO_DA_MARCA]: erroDaApi(403, 'PERMISSION_DENIED', 'da API') }, VIGENTE),
    )
    const acoes = quantos(api, ACOES_DA_MARCA)
    await tocar('Ver histórico')
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DA_MARCA)).toBe(acoes + 1))
  })

  it.each(['um 401', 'a saída'])('%s apaga a administração e os envios, e mantém a marca', async (modo) => {
    const chaves = espiarCache()
    const api = await abrir(apiDaMarca({ [HISTORICO_DA_MARCA]: () => json(200, []) }, VIGENTE))
    await tocar('Ver histórico')
    await screen.findByText('Nenhuma alteração registrada ainda.')
    expect(chaves()).toContain('marca-admin')
    const { Directory, Paths } = sistemaDeArquivosComEnviosFalso
    new Directory(Paths.cache, 'envios').create()
    const sobra = 'file:///cache/envios/sobra.png'
    arquivosEnvioEstado.gravados.set(sobra, new Uint8Array([1]))

    if (modo === 'um 401') {
      api.rotas[SALVAR_MARCA] = erroDaApi(401, 'NOT_AUTHENTICATED')
      await tocar('Salvar identidade')
    } else {
      await fireEvent.press(screen.getByTestId('marca-voltar'))
      await screen.findByTestId('mais-sair')
      await confirmarCom('Sair')
    }

    expect(await screen.findByTestId('entrada-botao-entrar')).toBeOnTheScreen()
    expect(chaves()).not.toContain('marca-admin')
    expect(chaves()).toContain('marca')
    expect(arquivosEnvioEstado.gravados.has(sobra)).toBe(false)
  })

  it('imagem de fora da API não é pedida', async () => {
    await abrir(
      apiDaMarca(
        {},
        marcaVigente({
          escudo_url: 'https://fora.example/escudo.png',
          icones: { inicio: '//fora.example/icone.png' },
        }),
      ),
    )
    const enderecos = screen.queryAllByRole('image').map((imagem) => JSON.stringify(imagem.props.source))
    expect(enderecos.join(' ')).not.toContain('fora.example')
  })
})
