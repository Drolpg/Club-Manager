import { fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { MARCA_DO_CLUBE } from '@/test/marcaFalsa'
import { abrirMarca, apiDaMarca, MARCA, marcaVigente, SALVAR_MARCA } from '@/test/marcaGestaoFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import { abrirMais, quantos } from '@/test/usuariosFalsos'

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

const AVISO = {
  tema: 'claro',
  papel: 'primaria',
  cor_original: '#FDE047',
  cor_ajustada: '#756720',
  contraste: 4.52,
}
const TEXTO_DO_AVISO = 'Tema claro (primaria): #FDE047 ajustado para #756720 (contraste 4.52:1).'
const CABECALHO_DOS_AVISOS = 'Ajustes automáticos de contraste WCAG AA (≥ 4,5:1):'

// A marca como a API a devolve depois de salvar: nome, tema padrão e primária novos.
const SALVA = marcaVigente({
  nome_do_clube: 'Clube Novo',
  cor_primaria: '#FDE047',
  tema_padrao: 'escuro',
  temas: {
    ...MARCA_DO_CLUBE.temas,
    escuro: { ...MARCA_DO_CLUBE.temas.escuro, '--marca-primaria': '#FACC15', '--destaque-acao': '#FACC15' },
  },
  avisos_contraste: [AVISO],
})

const campo = (rotulo: string) => screen.getByLabelText(rotulo)
const salvar = () => screen.getByRole('button', { name: 'Salvar identidade' })
const corDoBotao = () => StyleSheet.flatten(salvar().props.style).backgroundColor
const amostra = (id: string) =>
  StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style).backgroundColor

async function preencher() {
  await screen.findByDisplayValue('Esporte Clube Exemplo')
  await fireEvent.changeText(campo('Nome do clube'), 'Clube Novo')
  await fireEvent.changeText(campo('Cor primária'), '#FDE047')
  await fireEvent.press(screen.getByRole('radio', { name: 'Escuro' }))
}

describe('identidade da marca (RF-169, RF-112)', () => {
  it('carrega os valores vigentes, com amostra de cada cor', async () => {
    await abrirMarca(apiDaMarca())
    expect(await screen.findByDisplayValue('Esporte Clube Exemplo')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Identidade e cores' })).toBeOnTheScreen()
    expect(screen.getByText('Configure o nome do clube, a paleta base e o tema padrão.')).toBeOnTheScreen()
    expect(campo('Nome do clube').props.maxLength).toBe(80)
    for (const [rotulo, valor, id] of [
      ['Cor primária', '#0A7D32', 'amostra-cor_primaria'],
      ['Cor secundária', '#222222', 'amostra-cor_secundaria'],
      ['Cor acento', '#B45309', 'amostra-cor_acento'],
    ] as const) {
      expect(campo(rotulo).props.value).toBe(valor)
      expect(campo(rotulo).props.maxLength).toBe(7)
      expect(amostra(id)).toBe(valor)
    }
    expect(screen.getByRole('radio', { name: 'Claro' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Escuro' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'Neutro' })).not.toBeChecked()
    expect(screen.queryByText(CABECALHO_DOS_AVISOS)).toBeNull()
  })

  it('a amostra fica na linha da caixa de texto, para acompanhar a fonte do sistema', async () => {
    await abrirMarca(apiDaMarca())
    await screen.findByDisplayValue('#0A7D32')
    const linha = screen.getByTestId('amostra-cor_primaria', { includeHiddenElements: true }).parent!
    expect(within(linha).getByLabelText('Cor primária')).toBeOnTheScreen()
    // O rótulo fica acima da linha: a fonte grande não desalinha a amostra.
    expect(within(linha).queryByText('Cor primária')).toBeNull()
  })

  it('a amostra segue o texto válido e volta à cor vigente no texto incompleto', async () => {
    await abrirMarca(apiDaMarca())
    await screen.findByDisplayValue('#0A7D32')
    const antes = corDoBotao()
    await fireEvent.changeText(campo('Cor primária'), '#FDE047')
    expect(amostra('amostra-cor_primaria')).toBe('#FDE047')
    // Sem prévia antes de salvar: o tema do app não muda com o rascunho.
    expect(corDoBotao()).toBe(antes)
    await fireEvent.changeText(campo('Cor primária'), '#FD')
    expect(amostra('amostra-cor_primaria')).toBe('#0A7D32')
  })

  it('mostra ao abrir os avisos de contraste que a marca vigente já traz', async () => {
    await abrirMarca(apiDaMarca({}, marcaVigente({ avisos_contraste: [AVISO] })))
    expect(await screen.findByText(TEXTO_DO_AVISO)).toBeOnTheScreen()
    expect(screen.getByText(CABECALHO_DOS_AVISOS)).toBeOnTheScreen()
  })

  it('salva e aplica na hora o que a API devolveu, sem depender de nova leitura', async () => {
    const api = apiDaMarca()
    api.rotas[SALVAR_MARCA] = () => {
      // A releitura em segundo plano falha: o que aparece vem da resposta do próprio salvamento.
      api.rotas[MARCA] = erroDaApi(500, 'INTERNAL_ERROR')
      return json(200, SALVA)
    }
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId('mais-marca'))
    await preencher()
    await fireEvent.press(salvar())

    expect(await screen.findByText('Identidade salva com sucesso.')).toBeOnTheScreen()
    expect(api.pedidos.find((pedido) => pedido.rota === SALVAR_MARCA)?.corpo).toEqual({
      nome_do_clube: 'Clube Novo',
      cor_primaria: '#FDE047',
      cor_secundaria: '#222222',
      cor_acento: '#B45309',
      tema_padrao: 'escuro',
    })
    expect(await screen.findByText(TEXTO_DO_AVISO)).toBeOnTheScreen()
    await waitFor(() => expect(corDoBotao()).toBe('#FACC15'))
    expect(guardado.has('cm.tema')).toBe(false)

    await fireEvent.press(screen.getByTestId('marca-voltar'))
    expect(await screen.findByRole('radio', { name: 'Escuro, padrão do clube' })).toBeChecked()
    await fireEvent.press(screen.getByRole('tab', { name: 'Início' }))
    expect(await screen.findByText('Clube Novo')).toBeOnTheScreen()
  })

  it('mostra os erros por campo da API, sem validar a cor no app', async () => {
    const api = apiDaMarca({
      [SALVAR_MARCA]: erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
        nome_do_clube: ['Informe o nome do clube.'],
        cor_primaria: ['Informe a cor no formato #RRGGBB.'],
        cor_secundaria: ['Secundária inválida.'],
        cor_acento: ['Acento inválido.'],
        tema_padrao: ['Tema inválido.'],
      }),
    })
    await abrirMarca(api)
    await screen.findByDisplayValue('#0A7D32')
    await fireEvent.changeText(campo('Cor primária'), 'azul')
    await fireEvent.press(salvar())

    expect(await screen.findByText('Informe a cor no formato #RRGGBB.')).toBeOnTheScreen()
    for (const texto of [
      'Informe o nome do clube.',
      'Secundária inválida.',
      'Acento inválido.',
      'Tema inválido.',
      'Confira os campos destacados.',
    ]) {
      expect(screen.getByText(texto)).toBeOnTheScreen()
    }
    expect(api.pedidos.find((pedido) => pedido.rota === SALVAR_MARCA)?.corpo).toMatchObject({
      cor_primaria: 'azul',
    })
    // O rascunho fica na tela para a correção.
    expect(campo('Cor primária').props.value).toBe('azul')
    expect(screen.queryByText('Identidade salva com sucesso.')).toBeNull()
  })

  it('sem campo destacado, mostra o primeiro erro que a API devolveu', async () => {
    const api = apiDaMarca({
      [SALVAR_MARCA]: erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
        escudo_id: ['Ativo de marca não encontrado.'],
      }),
    })
    await abrirMarca(api)
    await screen.findByDisplayValue('#0A7D32')
    await fireEvent.press(salvar())
    expect(await screen.findByText('Ativo de marca não encontrado.')).toBeOnTheScreen()
  })

  it('num 403, mostra a mensagem da API', async () => {
    const api = apiDaMarca({ [SALVAR_MARCA]: erroDaApi(403, 'CODIGO_SEM_TEXTO', 'Recusado pela API.') })
    await abrirMarca(api)
    await screen.findByDisplayValue('#0A7D32')
    await fireEvent.press(salvar())
    expect(await screen.findByText('Recusado pela API.')).toBeOnTheScreen()
  })

  it('um pedido por vez: o botão fica ocupado até a resposta', async () => {
    let responder: (resposta: Response) => void = () => {}
    const api = apiDaMarca({
      [SALVAR_MARCA]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await abrirMarca(api)
    await screen.findByDisplayValue('#0A7D32')
    await fireEvent.press(salvar())
    await waitFor(() => expect(salvar()).toBeDisabled())
    await fireEvent.press(salvar())
    expect(quantos(api, SALVAR_MARCA)).toBe(1)
    responder(json(200, SALVA))
    expect(await screen.findByText('Identidade salva com sucesso.')).toBeOnTheScreen()
    expect(salvar()).toBeEnabled()
  })

  it('sem a marca carregada, mostra o erro e tenta de novo', async () => {
    const api = apiDaMarca({ [MARCA]: erroDaApi(500, 'INTERNAL_ERROR') })
    await abrirMarca(api)
    // A marca pública tenta de novo sozinha antes de dar o erro.
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' }, { timeout: 15_000 })
    expect(screen.queryByRole('button', { name: 'Salvar identidade' })).toBeNull()
    api.rotas[MARCA] = () => json(200, marcaVigente())
    await fireEvent.press(tentar)
    expect(await screen.findByDisplayValue('Esporte Clube Exemplo')).toBeOnTheScreen()
  }, 30_000)
})
