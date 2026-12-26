import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import {
  abrirDetalhe,
  apiDoDetalhe,
  CONTEUDO_DO_GASTO,
  COTACAO,
  DETALHE,
  versao,
} from '@/test/aprovacoesFalsas'
import { arquivosFalsos, limparArquivos } from '@/test/arquivosFalsos'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-file-system', () => jest.requireActual('@/test/arquivosFalsos').sistemaDeArquivosFalso)

const PASTA = 'file:///cache/anexos'
const comPdf = () =>
  new Response(new Uint8Array([0x25, 0x50]), { status: 200, headers: { 'Content-Type': 'application/pdf' } })
const GASTO = versao({ conteudo: CONTEUDO_DO_GASTO, resumo: 'Bolas de treino' })

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparArquivos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function baixarCotacao(falsa: ReturnType<typeof apiDoDetalhe>) {
  await abrirDetalhe(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Abrir cotação (cotacao.pdf)' }))
  await waitFor(() => expect(arquivosFalsos.gravados.size).toBe(1))
}

describe('segurança das aprovações no app', () => {
  it('sair apaga os anexos baixados', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => void botoes?.[1]?.onPress?.())
    const falsa = apiDoDetalhe({ versoes: [GASTO] }, { [COTACAO]: comPdf })
    await baixarCotacao(falsa)
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar para Aprovações' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }))
    await screen.findByLabelText('Nome de usuário ou e-mail')
    expect(arquivosFalsos.gravados.size).toBe(0)
    expect(arquivosFalsos.pastas.has(PASTA)).toBe(false)
  })

  it('uma resposta 401 encerra a sessão e apaga os anexos baixados', async () => {
    const falsa = apiDoDetalhe({ versoes: [GASTO] }, { [COTACAO]: comPdf })
    await baixarCotacao(falsa)
    falsa.rotas[DETALHE] = erroDaApi(401, 'NOT_AUTHENTICATED')
    const rolagem = screen.getByTestId('detalhe-da-solicitacao')
    await act(async () => rolagem.props.refreshControl.props.onRefresh())
    await screen.findByLabelText('Nome de usuário ou e-mail')
    expect(arquivosFalsos.gravados.size).toBe(0)
    expect(arquivosFalsos.pastas.has(PASTA)).toBe(false)
  })

  it('a abertura do app apaga os anexos que tenham ficado de antes', async () => {
    arquivosFalsos.pastas.add(PASTA)
    arquivosFalsos.gravados.set(`${PASTA}/antigo.pdf`, new Uint8Array([1]))
    await abrirApp(apiDoDetalhe())
    await screen.findByText(/^Olá/)
    expect(arquivosFalsos.gravados.size).toBe(0)
    expect(arquivosFalsos.apagadas).toContain(PASTA)
  })

  it('nenhum log traz o endereço, o ID ou o nome do anexo', async () => {
    const espioes = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel).mockImplementation(() => undefined),
    )
    await baixarCotacao(apiDoDetalhe({ versoes: [GASTO] }, { [COTACAO]: comPdf }))
    const escrito = espioes.flatMap((espiao) => espiao.mock.calls.flat().map(String)).join('\n')
    expect(escrito).not.toContain(CONTEUDO_DO_GASTO.cotacao_id)
    expect(escrito).not.toContain('cotacao.pdf')
    expect(escrito).not.toContain('/financeiro/cotacoes/')
  })

  it('texto da API com marcação aparece como texto no detalhe', async () => {
    const marcado = '<img src=x onerror=alert(1)>'
    await abrirDetalhe(apiDoDetalhe({ versoes: [versao({ resumo: marcado })] }))
    expect(await screen.findByRole('header', { name: marcado })).toBeOnTheScreen()
  })
})
