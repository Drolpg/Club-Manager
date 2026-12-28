import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { DIRETOR, erro, simularApi } from './test/api'
import { COMO_ADMIN } from './test/dados'

// A tela do administrador que publica e retira as versões do aplicativo (RF-196 a RF-198).

const versao = (codigo: number, extra: Record<string, unknown> = {}) => ({
  id: `v-${codigo}`,
  versao: `1.${codigo}.0`,
  codigo,
  novidades: `Novidades da ${codigo}`,
  tamanho: 35_000_000,
  sha256: 'ab'.repeat(32),
  atual: false,
  arquivo_no_servidor: true,
  publicada_por: 'Ana Admin',
  publicada_em: '2027-01-10T12:00:00-03:00',
  retirada_por: null,
  retirada_em: null,
  motivo_da_retirada: '',
  ...extra,
})

const RETIRADA = {
  retirada_por: 'Ana Admin',
  retirada_em: '2027-01-11T12:00:00-03:00',
  motivo_da_retirada: 'Fecha sozinho.',
}

const LISTA = 'GET /aplicativo/versoes/?limite=20'
const PUBLICAR = 'POST /aplicativo/versoes/'
const RETIRAR = 'POST /aplicativo/versoes/v-3/retirar/'
const rotas = (extra: Record<string, unknown> = {}) => ({
  ...COMO_ADMIN,
  [LISTA]: { itens: [versao(3, { atual: true }), versao(2)], tem_mais: false },
  ...extra,
})

const APK = new File(['bytes'], 'app.apk', { type: 'application/vnd.android.package-archive' })
const campoDoArquivo = () => screen.findByLabelText('Arquivo do aplicativo (.apk), de até 60 MB')

async function preencher(user: ReturnType<typeof userEvent.setup>, arquivo = APK) {
  await user.upload(await campoDoArquivo(), arquivo)
  await user.type(screen.getByLabelText('O que mudou'), 'Avisos novos.')
}
const publicar = () => screen.getByRole('button', { name: 'Publicar versão' })
const item = (nome: string) => screen.findByRole('listitem', { name: nome })

afterEach(() => vi.unstubAllGlobals())

describe('tela "Versões do aplicativo"', () => {
  it('lista as versões, com a oferecida, a retirada e a que perdeu o arquivo', async () => {
    simularApi(
      rotas({
        [LISTA]: {
          itens: [
            versao(4, RETIRADA),
            versao(3, { atual: true }),
            versao(2, { arquivo_no_servidor: false }),
          ],
          tem_mais: false,
        },
      }),
    )
    abrir('/admin/aplicativo')

    const retirada = await item('Versão 1.4.0')
    expect(retirada).toHaveTextContent('Retirada')
    expect(retirada).toHaveTextContent('Retirada por Ana Admin em 11/01/2027: Fecha sozinho.')
    expect(within(retirada).queryByRole('button', { name: /Retirar/ })).not.toBeInTheDocument()
    expect(await item('Versão 1.3.0')).toHaveTextContent('Oferecida agora')
    expect(await item('Versão 1.2.0')).toHaveTextContent(
      'O arquivo não está no servidor. Envie o mesmo arquivo de novo.',
    )
  })

  it('publica com a chave de envio, limpa o formulário e relê a lista', async () => {
    let publicou = false
    const chamadas = simularApi(
      rotas({
        [LISTA]: () => ({
          itens: [...(publicou ? [versao(4, { atual: true })] : []), versao(3, { atual: !publicou })],
          tem_mais: false,
        }),
        [PUBLICAR]: () => {
          publicou = true
          return [201, versao(4, { atual: true })]
        },
      }),
    )
    const user = userEvent.setup()
    abrir('/admin/aplicativo')
    await preencher(user)
    await user.click(publicar())

    expect(
      await screen.findByText(
        'Versão 1.4.0 (código 4) publicada. Quem tem uma versão anterior com o aviso vai vê-lo ao abrir o ' +
          'aplicativo.',
      ),
    ).toBeInTheDocument()
    expect(await item('Versão 1.4.0')).toHaveTextContent('Oferecida agora')
    const envio = chamadas.find((chamada) => chamada.metodo === 'POST')!
    expect(envio.corpo).toEqual({ arquivo: 'app.apk', novidades: 'Avisos novos.' })
    expect(envio.cabecalhos['Idempotency-Key']).toBeTruthy()
    expect(screen.getByLabelText('O que mudou')).toHaveValue('')
    expect((await campoDoArquivo()) as HTMLInputElement).toHaveProperty('files.length', 0)
  })

  it('durante o envio, avisa para não fechar, e o clique duplo envia uma vez', async () => {
    const chamadas = simularApi(rotas())
    const original = globalThis.fetch
    let responder: (resposta: Response) => void = () => {}
    vi.stubGlobal('fetch', (url: string, init: RequestInit = {}) => {
      if (init.method !== 'POST') return original(url, init)
      chamadas.push({ metodo: 'POST', caminho: url, corpo: null, cabecalhos: {} })
      return new Promise<Response>((resolver) => {
        responder = resolver
      })
    })
    const user = userEvent.setup()
    abrir('/admin/aplicativo')
    await preencher(user)
    const botao = publicar()
    await act(async () => {
      botao.click()
      botao.click()
    })

    expect(await screen.findByText('Enviando e conferindo. Não feche esta página.')).toBeInTheDocument()
    expect(botao).toBeDisabled()
    expect(chamadas.filter((chamada) => chamada.metodo === 'POST')).toHaveLength(1)
    await act(async () => responder(new Response(JSON.stringify(versao(4)), { status: 201 })))
    expect(await screen.findByText(/^Versão 1\.4\.0 \(código 4\) publicada/)).toBeInTheDocument()
    expect(screen.queryByText(/^Enviando e conferindo/)).not.toBeInTheDocument()
  })

  it.each([
    [422, 'ASSINATURA_DO_APLICATIVO_INVALIDA', 'A assinatura deste arquivo não confere.'],
    [422, 'APLICATIVO_INVALIDO', 'Este arquivo não é o aplicativo do clube.'],
    [422, 'APLICATIVO_DE_OUTRO_ENDERECO', 'Este arquivo foi gerado para outro endereço.'],
    [422, 'PUBLICACAO_DO_APLICATIVO_DESLIGADA', 'Falta configurar no servidor a impressão digital da chave.'],
    [409, 'VERSAO_DO_APLICATIVO_ANTIGA', 'Já existe a versão 1.3.0, código 3.'],
  ])('a recusa %s %s aparece com o texto da API, e o preenchido fica', async (status, codigo, texto) => {
    simularApi(rotas({ [PUBLICAR]: erro(status, codigo, texto) }))
    const user = userEvent.setup()
    abrir('/admin/aplicativo')
    await preencher(user)
    await user.click(publicar())

    expect(await screen.findByRole('alert')).toHaveTextContent(texto)
    expect(screen.getByLabelText('O que mudou')).toHaveValue('Avisos novos.')
  })

  it('arquivo acima de 60 MB nem é enviado', async () => {
    const chamadas = simularApi(rotas())
    const user = userEvent.setup()
    abrir('/admin/aplicativo')
    const grande = new File(['x'], 'grande.apk', { type: APK.type })
    Object.defineProperty(grande, 'size', { value: 60_000_001 })
    await preencher(user, grande)
    await user.click(publicar())

    expect(await screen.findByText('O arquivo passa de 60 MB.')).toBeInTheDocument()
    expect(chamadas.some((chamada) => chamada.metodo === 'POST')).toBe(false)
  })

  it('a recusa do proxy por tamanho, sem o formato da API, tem o mesmo texto', async () => {
    simularApi(rotas({ [PUBLICAR]: [413, null] }))
    const user = userEvent.setup()
    abrir('/admin/aplicativo')
    await preencher(user)
    await user.click(publicar())

    expect(await screen.findByText('O arquivo passa de 60 MB.')).toBeInTheDocument()
  })

  it('sem arquivo, pede o arquivo e não envia', async () => {
    const chamadas = simularApi(rotas())
    const user = userEvent.setup()
    abrir('/admin/aplicativo')
    await campoDoArquivo()
    await user.type(screen.getByLabelText('O que mudou'), 'Avisos novos.')
    await user.click(publicar())

    expect(await screen.findByText('Escolha o arquivo do aplicativo.')).toBeInTheDocument()
    expect(chamadas.some((chamada) => chamada.metodo === 'POST')).toBe(false)
  })

  it('pergunta antes de retirar, exige o motivo e relê a lista', async () => {
    let retirou = false
    const chamadas = simularApi(
      rotas({
        [LISTA]: () => ({
          itens: retirou
            ? [versao(3, RETIRADA), versao(2, { atual: true })]
            : [versao(3, { atual: true }), versao(2)],
          tem_mais: false,
        }),
        [RETIRAR]: () => {
          retirou = true
          return versao(3)
        },
      }),
    )
    const user = userEvent.setup()
    abrir('/admin/aplicativo')
    await user.click(await screen.findByRole('button', { name: 'Retirar a versão 1.3.0' }))

    const pergunta = screen.getByRole('form', { name: 'Retirar a versão 1.3.0' })
    expect(pergunta).toHaveTextContent(
      'Retirar a versão 1.3.0? Ela deixa de ser oferecida. Quem já instalou continua com ela. Para ' +
        'corrigir, publique outra com código maior.',
    )
    expect(chamadas.some((chamada) => chamada.metodo === 'POST')).toBe(false)
    await user.type(within(pergunta).getByLabelText('Motivo'), 'Fecha sozinho.')
    await user.click(within(pergunta).getByRole('button', { name: 'Retirar versão' }))

    expect(await screen.findByText('Versão 1.3.0 retirada.')).toBeInTheDocument()
    await waitFor(async () =>
      expect(await item('Versão 1.2.0')).toHaveTextContent('Oferecida agora'),
    )
    expect(chamadas.find((chamada) => chamada.metodo === 'POST')!.corpo).toEqual({ motivo: 'Fecha sozinho.' })
    expect(screen.queryByRole('form', { name: 'Retirar a versão 1.3.0' })).not.toBeInTheDocument()
  })

  it('cancelar a retirada não chama a API, e pergunta antes de perder o motivo', async () => {
    const chamadas = simularApi(rotas())
    const user = userEvent.setup()
    abrir('/admin/aplicativo')
    await user.click(await screen.findByRole('button', { name: 'Retirar a versão 1.3.0' }))
    await user.type(screen.getByLabelText('Motivo'), 'Fecha')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(chamadas.some((chamada) => chamada.metodo === 'POST')).toBe(false)
  })

  it('a retirada que falha diz por quê, e o motivo fica', async () => {
    simularApi(rotas({ [RETIRAR]: erro(409, 'VERSAO_JA_RETIRADA', 'Esta versão já foi retirada.') }))
    const user = userEvent.setup()
    abrir('/admin/aplicativo')
    await user.click(await screen.findByRole('button', { name: 'Retirar a versão 1.3.0' }))
    await user.type(screen.getByLabelText('Motivo'), 'Fecha sozinho.')
    await user.click(screen.getByRole('button', { name: 'Retirar versão' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Esta versão já foi retirada.')
    expect(screen.getByLabelText('Motivo')).toHaveValue('Fecha sozinho.')
  })

  it('traz as mais antigas a partir do código da última', async () => {
    simularApi(
      rotas({
        [LISTA]: { itens: [versao(3, { atual: true })], tem_mais: true },
        [`${LISTA}&antes=3`]: { itens: [versao(2)], tem_mais: false },
      }),
    )
    const user = userEvent.setup()
    abrir('/admin/aplicativo')
    await user.click(await screen.findByRole('button', { name: 'Carregar mais' }))

    expect(await item('Versão 1.2.0')).toBeInTheDocument()
    expect(await item('Versão 1.3.0')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).not.toBeInTheDocument()
  })

  it('sem nenhuma versão, diz isso', async () => {
    simularApi(rotas({ [LISTA]: { itens: [], tem_mais: false } }))
    abrir('/admin/aplicativo')
    expect(await screen.findByText('Nenhuma versão publicada ainda.')).toBeInTheDocument()
  })

  it('só o administrador chega a ela', async () => {
    simularApi({ ...rotas(), 'GET /acesso/sessao/': { usuario: DIRETOR } })
    abrir('/admin/aplicativo')
    await screen.findByRole('link', { name: 'Aplicativo' })
    expect(screen.queryByRole('heading', { name: 'Versões do aplicativo' })).not.toBeInTheDocument()
  })
})
