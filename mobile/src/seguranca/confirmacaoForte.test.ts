import { AppState, type AppStateStatus } from 'react-native'

import {
  definirNivel,
  falharAoLerONivel,
  NIVEL,
  pedidosDeConfirmacao,
  quebrarConfirmacao,
  recusarConfirmacao,
  segurarConfirmacao,
} from '@/test/protecaoFalsa'
import { mensagemDoErro } from '@/textos'

import {
  ErroDeConfirmacaoForte,
  exigirConfirmacaoForte,
  limparConfirmacaoForte,
  reiniciarConfirmacaoForte,
} from './confirmacaoForte'

const INICIO = 1_800_000_000_000
const SEM_BLOQUEIO = 'Configure um bloqueio de tela para fazer isto.'
const CANCELADA = 'Confirmação cancelada. A ação não foi executada.'
const FALHOU = 'Não foi possível confirmar sua identidade neste aparelho. Tente de novo.'

let agora = INICIO
let mudarDeEstado: (situacao: AppStateStatus) => void = () => undefined

beforeEach(() => {
  reiniciarConfirmacaoForte()
  agora = INICIO
  jest.spyOn(Date, 'now').mockImplementation(() => agora)
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, ouvinte) => {
    mudarDeEstado = ouvinte
    return { remove: () => undefined }
  })
})

afterEach(() => {
  jest.restoreAllMocks()
})

const passar = (milissegundos: number) => (agora += milissegundos)
/** Deixa o que já foi agendado rodar, até o prompt estar aberto. */
const esvaziarFila = () => new Promise<void>((resolver) => setImmediate(() => resolver()))

async function recusa(): Promise<string> {
  const erro: unknown = await exigirConfirmacaoForte().then(
    () => null,
    (falha: unknown) => falha,
  )
  expect(erro).toBeInstanceOf(ErroDeConfirmacaoForte)
  return mensagemDoErro(erro)
}

describe('confirmação forte do aparelho (ADR-027)', () => {
  it('sem bloqueio de tela, recusa sem abrir o prompt do sistema', async () => {
    definirNivel(NIVEL.NENHUM)
    expect(await recusa()).toBe(SEM_BLOQUEIO)
    expect(pedidosDeConfirmacao).toHaveLength(0)
  })

  it.each([NIVEL.SEGREDO, NIVEL.BIOMETRIA_FRACA, NIVEL.BIOMETRIA_FORTE])(
    'no nível %i, pede ao sistema com a credencial de tela como alternativa',
    async (nivel) => {
      definirNivel(nivel)
      await exigirConfirmacaoForte()
      expect(pedidosDeConfirmacao).toEqual([
        {
          promptMessage: 'Confirmar identidade',
          promptDescription:
            'Confirme com sua biometria ou bloqueio de tela para concluir esta ação.',
          disableDeviceFallback: false,
        },
      ])
    },
  )

  it.each([
    ['user_cancel', CANCELADA],
    ['system_cancel', CANCELADA],
    ['app_cancel', CANCELADA],
    ['lockout', FALHOU],
    ['timeout', FALHOU],
    ['authentication_failed', FALHOU],
    ['unknown', FALHOU],
    ['not_enrolled', SEM_BLOQUEIO],
    ['passcode_not_set', SEM_BLOQUEIO],
  ])('%s recusa com o texto do catálogo', async (erro, texto) => {
    recusarConfirmacao(erro)
    expect(await recusa()).toBe(texto)
  })

  it('a falha do módulo nativo recusa', async () => {
    quebrarConfirmacao()
    expect(await recusa()).toBe(FALHOU)
  })

  it('a falha ao ler o nível recusa sem abrir o prompt', async () => {
    falharAoLerONivel()
    expect(await recusa()).toBe(FALHOU)
    expect(pedidosDeConfirmacao).toHaveLength(0)
  })
})

describe('janela da confirmação', () => {
  const pedir = async () => {
    await exigirConfirmacaoForte()
    return pedidosDeConfirmacao.length
  }

  it('vale por 2 minutos', async () => {
    expect(await pedir()).toBe(1)
    passar(2 * 60_000 - 1)
    expect(await pedir()).toBe(1)
    passar(1)
    expect(await pedir()).toBe(2)
  })

  it('não vale com o relógio atrasado depois da confirmação', async () => {
    await pedir()
    passar(-60_000)
    expect(await pedir()).toBe(2)
  })

  it('continua depois de até 30 segundos em segundo plano', async () => {
    await pedir()
    mudarDeEstado('background')
    passar(30_000)
    mudarDeEstado('active')
    expect(await pedir()).toBe(1)
  })

  it('acaba depois de mais de 30 segundos em segundo plano', async () => {
    await pedir()
    mudarDeEstado('background')
    passar(20_000)
    mudarDeEstado('inactive')
    passar(10_001)
    mudarDeEstado('active')
    expect(await pedir()).toBe(2)
  })

  it('acaba quando o nível de bloqueio muda', async () => {
    await pedir()
    definirNivel(NIVEL.SEGREDO)
    expect(await pedir()).toBe(2)
  })

  it('o bloqueio removido recusa a ação seguinte', async () => {
    await pedir()
    definirNivel(NIVEL.NENHUM)
    expect(await recusa()).toBe(SEM_BLOQUEIO)
    definirNivel(NIVEL.BIOMETRIA_FORTE)
    expect(await pedir()).toBe(2)
  })

  it('a limpeza acaba com ela', async () => {
    await pedir()
    limparConfirmacaoForte()
    expect(await pedir()).toBe(2)
  })

  it('a sessão encerrada com o prompt aberto descarta a confirmação', async () => {
    const responder = segurarConfirmacao()
    const pedido = recusa()
    await esvaziarFila()
    limparConfirmacaoForte()
    responder()
    expect(await pedido).toBe(CANCELADA)
    const depois = segurarConfirmacao()
    const seguinte = exigirConfirmacaoForte()
    await esvaziarFila()
    depois()
    await seguinte
    expect(pedidosDeConfirmacao).toHaveLength(2)
  })

  it('o segundo plano durante o próprio prompt não descarta a confirmação', async () => {
    const responder = segurarConfirmacao()
    const pedido = exigirConfirmacaoForte()
    await esvaziarFila()
    mudarDeEstado('background')
    passar(45_000)
    mudarDeEstado('active')
    responder()
    await pedido
    expect(await pedir()).toBe(1)
  })
})
