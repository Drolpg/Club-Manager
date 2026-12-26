import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import { useState, type ComponentProps } from 'react'
import { AccessibilityInfo, Keyboard, StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { contraste } from '@/test/contraste'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'
import { fixarHoje } from '@/test/relogio'

import { CampoDeData, CampoDeHora } from './index'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(() => {
  limparArmazenamento()
  mockEscala = 1
  fixarHoje(2026, 12, 26)
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

type Props = Partial<ComponentProps<typeof CampoDeData>>

async function mostrar(props: Props = {}, comHora = false) {
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  const aoMudar = jest.fn()
  function Tela() {
    const [valor, definirValor] = useState(props.valor ?? '')
    const comuns = {
      rotulo: 'Vencimento',
      testID: 'venc',
      valor,
      aoMudar: (novo: string) => {
        aoMudar(novo)
        definirValor(novo)
      },
    }
    return (
      <Provedores>
        {comHora ? <CampoDeHora {...comuns} /> : <CampoDeData {...props} {...comuns} />}
      </Provedores>
    )
  }
  await renderRouter({ index: Tela })
  await screen.findByLabelText('Vencimento')
  return aoMudar
}

const campo = () => screen.getByLabelText('Vencimento')
const abrir = () => fireEvent.press(screen.getByTestId('venc-calendario'))
const quadro = () => screen.queryByTestId('venc-quadro')
const botao = (name: string | RegExp) => screen.getByRole('button', { name })
const estilo = (elemento: { props: { style?: unknown } }) =>
  StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>

describe('campo de data', () => {
  it('pede o teclado numérico, mostra o formato como dica e põe as barras', async () => {
    await mostrar()
    expect(campo().props).toMatchObject({ keyboardType: 'number-pad', placeholder: 'dd/mm/aaaa' })
    expect(campo().props.accessibilityHint).toContain('dd/mm/aaaa')
    await fireEvent.changeText(campo(), '261')
    expect(campo().props.value).toBe('26/1')
  })

  it('avisa na hora a data que não existe', async () => {
    await mostrar()
    await fireEvent.changeText(campo(), '31/02/2026')
    expect(screen.getByRole('alert')).toHaveTextContent(/^Data inválida/)
    await fireEvent.changeText(campo(), '28/02/2026')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('a data pela metade só é avisada ao sair do campo', async () => {
    await mostrar()
    await fireEvent(campo(), 'focus')
    await fireEvent.changeText(campo(), '2612')
    expect(screen.queryByRole('alert')).toBeNull()
    await fireEvent(campo(), 'blur')
    expect(screen.getByRole('alert')).toHaveTextContent('Data incompleta. Use dd/mm/aaaa.')
  })

  it('diz que não entendeu o que foi colado e não troca o valor', async () => {
    const aoMudar = await mostrar({ valor: '26/12/2026' })
    await fireEvent.changeText(campo(), 'amanhã')
    expect(campo().props.value).toBe('26/12/2026')
    expect(aoMudar).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Não entendemos o que foi colado. Use dd/mm/aaaa.')
    await fireEvent.changeText(campo(), '2026-12-25')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(campo().props.value).toBe('25/12/2026')
  })

  it('o erro da API toma o lugar do aviso do app', async () => {
    await mostrar({ valor: '31/02/2026', erros: ['Informe uma data válida.'] })
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('alert')).toHaveTextContent('Informe uma data válida.')
  })

  it('a hora tem máscara e não tem calendário', async () => {
    await mostrar({}, true)
    await fireEvent.changeText(campo(), '1930')
    expect(campo().props).toMatchObject({ value: '19:30', placeholder: 'hh:mm' })
    expect(screen.queryByTestId('venc-calendario')).toBeNull()
    await fireEvent.changeText(campo(), '25:00')
    expect(screen.getByRole('alert')).toHaveTextContent(/^Hora inválida/)
  })
})

describe('quadro do calendário', () => {
  it('abre no mês da data, diz cada dia por extenso e marca o escolhido e o de hoje', async () => {
    await mostrar({ valor: '24/12/2026' })
    await abrir()
    expect(screen.getByText('dezembro')).toBeOnTheScreen()
    expect(screen.getByText('2026')).toBeOnTheScreen()
    const escolhido = botao('quinta-feira, 24 de dezembro de 2026, escolhido')
    const hoje = botao('sábado, 26 de dezembro de 2026, hoje')
    const comum = botao('sexta-feira, 25 de dezembro de 2026')
    expect(estilo(escolhido).backgroundColor).not.toBe(estilo(comum).backgroundColor)
    expect(estilo(hoje).borderColor).not.toBe(estilo(comum).borderColor)
  })

  it('a casa sem dia não tem moldura: não parece um dia que se escolhe', async () => {
    // Agosto de 2026 começa no sábado: seis casas vazias antes do dia 1 e cinco depois do 31.
    await mostrar({ valor: '10/08/2026' })
    await abrir()
    const vazias = screen.getAllByTestId('venc-casa-vazia')
    expect(vazias).toHaveLength(11)
    for (const vazia of vazias) expect(estilo(vazia).borderWidth).toBeUndefined()
  })

  it('tocar no dia escolhe e fecha', async () => {
    const aoMudar = await mostrar()
    await abrir()
    await fireEvent.press(botao('terça-feira, 1 de dezembro de 2026'))
    expect(aoMudar).toHaveBeenCalledWith('01/12/2026')
    expect(quadro()).toBeNull()
  })

  it('troca de mês e de ano pelas setas, e "Hoje" escolhe hoje', async () => {
    const aoMudar = await mostrar({ valor: '10/12/2026' })
    await abrir()
    await fireEvent.press(botao('Próximo mês'))
    expect(screen.getByText('janeiro')).toBeOnTheScreen()
    expect(screen.getByText('2027')).toBeOnTheScreen()
    await fireEvent.press(botao('Ano anterior'))
    await fireEvent.press(botao('Mês anterior'))
    expect(botao('quinta-feira, 25 de dezembro de 2025')).toBeOnTheScreen()
    await fireEvent.press(botao('Hoje'))
    expect(aoMudar).toHaveBeenCalledWith('26/12/2026')
    expect(quadro()).toBeNull()
  })

  it('não passa dos anos que a API aceita', async () => {
    await mostrar({ valor: '10/12/2100' })
    await abrir()
    expect(botao('Próximo mês')).toBeDisabled()
    expect(botao('Próximo ano')).toBeDisabled()
  })

  it.each([
    ['ate-hoje', 27, 25],
    ['desde-hoje', 25, 27],
  ] as const)('com o limite "%s", o dia %s fica desativado e o %s não', async (limite, fora, dentro) => {
    const aoMudar = await mostrar({ limite })
    await abrir()
    const dia = (numero: number) => botao(new RegExp(`, ${numero} de dezembro`))
    expect(dia(fora)).toBeDisabled()
    expect(dia(dentro)).not.toBeDisabled()
    expect(dia(26)).not.toBeDisabled()
    await fireEvent.press(dia(fora))
    expect(aoMudar).not.toHaveBeenCalled()
  })

  it('"Limpar" só existe no campo opcional e preenchido', async () => {
    const aoMudar = await mostrar({ valor: '10/12/2026', opcional: true })
    await abrir()
    await fireEvent.press(botao('Limpar'))
    expect(aoMudar).toHaveBeenCalledWith('')
    expect(quadro()).toBeNull()
    await abrir()
    expect(screen.queryByRole('button', { name: 'Limpar' })).toBeNull()
  })

  it('no obrigatório não há "Limpar"', async () => {
    await mostrar({ valor: '10/12/2026' })
    await abrir()
    expect(screen.queryByRole('button', { name: 'Limpar' })).toBeNull()
  })

  it('para mês, mostra os 12 meses e a troca de ano', async () => {
    const aoMudar = await mostrar({ tipo: 'mes', valor: '12/2026', limite: 'ate-hoje' })
    await abrir()
    expect(within(quadro()!).getAllByRole('button', { name: / de 2026/ })).toHaveLength(12)
    expect(botao('dezembro de 2026, escolhido, mês atual')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Próximo mês' })).toBeNull()
    await fireEvent.press(botao('Próximo ano'))
    expect(botao('janeiro de 2027')).toBeDisabled()
    await fireEvent.press(botao('Ano anterior'))
    await fireEvent.press(botao('março de 2026'))
    expect(aoMudar).toHaveBeenCalledWith('03/2026')
    expect(quadro()).toBeNull()
  })

  it('o foco vai ao quadro ao abrir, e volta ao campo ao fechar', async () => {
    const focar = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined)
    const soltar = jest.spyOn(Keyboard, 'dismiss')
    await mostrar()
    await abrir()
    expect(soltar).toHaveBeenCalled()
    await fireEvent(quadro()!, 'show')
    expect(focar).toHaveBeenCalledTimes(1)
    await fireEvent.press(botao('Fechar'))
    await waitFor(() => expect(focar).toHaveBeenCalledTimes(2))
    expect(focar.mock.calls.every(([, evento]) => evento === 'focus')).toBe(true)
    expect(focar.mock.calls[1]![0]).not.toBe(focar.mock.calls[0]![0])
  })

  it('o botão Voltar do Android fecha só o quadro', async () => {
    const aoMudar = await mostrar({ valor: '10/12/2026' })
    await abrir()
    await act(async () => quadro()!.props.onRequestClose())
    expect(quadro()).toBeNull()
    expect(campo().props.value).toBe('10/12/2026')
    expect(aoMudar).not.toHaveBeenCalled()
  })

  it('cabe em 360 dp com a letra a 200%, e cada alvo tem ao menos 44', async () => {
    mockEscala = 2
    await mostrar({ valor: '10/12/2026', opcional: true })
    await abrir()
    const fundo = estilo(screen.getByTestId('venc-fundo'))
    const cartao = estilo(screen.getByTestId('venc-cartao'))
    const respiro = 2 * (Number(fundo.padding) + Number(cartao.padding) + Number(cartao.borderWidth))
    expect((360 - respiro) / 7).toBeGreaterThanOrEqual(44)
    for (const alvo of within(quadro()!).getAllByRole('button')) {
      expect(Number(estilo(alvo).minHeight)).toBeGreaterThanOrEqual(44)
    }
    expect(Number(estilo(screen.getByTestId('venc-calendario')).minWidth)).toBeGreaterThanOrEqual(44)
    for (const texto of ['Vencimento', 'dezembro', '2026', '10', 'Hoje', 'Limpar', 'Fechar']) {
      expect(within(quadro()!).getByText(texto).props.allowFontScaling).not.toBe(false)
    }
  })

  it('o dia escolhido tem contraste de texto', async () => {
    await mostrar({ valor: '24/12/2026' })
    await abrir()
    const dia = botao(/, 24 de dezembro/)
    const numero = within(dia).getByText('24')
    expect(contraste(String(estilo(numero).color), String(estilo(dia).backgroundColor))).toBeGreaterThan(4.5)
  })
})
