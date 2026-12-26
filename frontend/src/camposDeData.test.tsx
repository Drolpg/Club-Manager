import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import user from '@testing-library/user-event'
import { useState, type ComponentProps, type FormEvent } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CampoDeData } from './CampoDeData'
import { CampoDeMes } from './CampoDeMes'
import { abrir } from './test/abrir'
import { ADMIN, SEM_GOOGLE, erro, simularApi } from './test/api'
import { abrirComEndereco } from './test/navegar'

// Datas e meses: escolher sem digitar formato, com limites que guiam e aviso na hora do período invertido.

const userEvent = user.setup({ delay: null })
const FIM_ANTES = 'O fim do período vem antes do início.'
const telas = import.meta.glob<string>(['./**/*.tsx', '!./**/*.test.tsx', '!./CampoDeData.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

const abrirCalendario = vi.fn()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 20, 15, 30) })
  abrirCalendario.mockReset()
  HTMLInputElement.prototype.showPicker = abrirCalendario
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(HTMLInputElement.prototype, 'showPicker')
})

function Data(props: Partial<ComponentProps<typeof CampoDeData>>) {
  const [valor, definirValor] = useState('')
  return <CampoDeData rotulo="Dia" value={valor} aoMudar={definirValor} {...props} />
}

function Mes({
  inicial = '',
  aoMudar,
  ...resto
}: { inicial?: string } & Partial<ComponentProps<typeof CampoDeMes>>) {
  const [valor, definirValor] = useState(inicial)
  const mudar = (novo: string) => {
    definirValor(novo)
    aoMudar?.(novo)
  }
  return <CampoDeMes rotulo="Mês" valor={valor} aoMudar={mudar} {...resto} />
}

const opcoes = (seletor: HTMLElement) =>
  within(seletor)
    .getAllByRole('option')
    .map((opcao) => opcao.textContent)

it('nenhuma tela usa o campo de mês do navegador, nem um campo de data fora do componente', () => {
  const fora = Object.entries(telas).filter(([, codigo]) =>
    /type="(month|week|date|datetime-local)"/.test(codigo),
  )
  expect(Object.keys(telas).length).toBeGreaterThan(40)
  expect(fora.map(([arquivo]) => arquivo)).toEqual([])
})

describe('campo de data', () => {
  it('abre o calendário ao clicar em qualquer ponto do campo', async () => {
    render(<Data />)
    await userEvent.click(screen.getByLabelText('Dia'))
    expect(abrirCalendario).toHaveBeenCalledTimes(1)
    expect(abrirCalendario.mock.contexts[0]).toBe(screen.getByLabelText('Dia'))
  })

  it('não abre ao chegar pelo teclado, e a data pode ser digitada', async () => {
    render(<Data />)
    await userEvent.tab()
    expect(screen.getByLabelText('Dia')).toHaveFocus()
    await userEvent.keyboard('2026-11-05')
    expect(screen.getByLabelText('Dia')).toHaveValue('2026-11-05')
    expect(abrirCalendario).not.toHaveBeenCalled()
  })

  it('segue funcionando onde o navegador não deixa abrir o calendário por código', async () => {
    Reflect.deleteProperty(HTMLInputElement.prototype, 'showPicker')
    render(<Data />)
    await userEvent.type(screen.getByLabelText('Dia'), '2026-11-05')
    expect(screen.getByLabelText('Dia')).toHaveValue('2026-11-05')
  })

  it('segue funcionando quando o navegador recusa abrir', async () => {
    abrirCalendario.mockImplementation(() => {
      throw new DOMException('x', 'NotAllowedError')
    })
    render(<Data />)
    await userEvent.type(screen.getByLabelText('Dia'), '2026-11-05')
    expect(screen.getByLabelText('Dia')).toHaveValue('2026-11-05')
  })

  it('guia o calendário pelos limites, sem prender o envio: quem recusa é a API', async () => {
    const enviar = vi.fn((evento: FormEvent) => evento.preventDefault())
    render(
      <form onSubmit={enviar}>
        <Data min="2026-01-01" max="2026-11-20" />
        <button type="submit">Enviar</button>
      </form>,
    )
    const campo = screen.getByLabelText('Dia')
    await userEvent.click(campo)
    expect(campo).toHaveAttribute('min', '2026-01-01')
    expect(campo).toHaveAttribute('max', '2026-11-20')
    await userEvent.type(campo, '2026-12-05')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(enviar).toHaveBeenCalledTimes(1)
    await userEvent.type(campo, '{Enter}')
    expect(enviar).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(campo).toHaveAttribute('max', '2026-11-20'))
    expect(campo).toHaveAttribute('min', '2026-01-01')
  })

  it('liga ao campo a dica, o aviso e o erro da API, e diz uma vez só a frase igual nos dois', () => {
    render(<Data dica="Dica" aviso={FIM_ANTES} erros={[FIM_ANTES, 'Outro erro']} />)
    const campo = screen.getByLabelText('Dia')
    expect(campo).toHaveAccessibleDescription(`Dica ${FIM_ANTES} Outro erro`)
    expect(campo).toBeInvalid()
    expect(screen.getByRole('alert')).toHaveTextContent(FIM_ANTES)
  })
})

describe('campo de mês', () => {
  it('escolhe o mês por extenso e o ano, e entrega AAAA-MM', async () => {
    const aoMudar = vi.fn()
    render(<Mes aoMudar={aoMudar} />)
    const mes = screen.getByRole('combobox', { name: 'Mês' })
    const ano = screen.getByRole('combobox', { name: 'Mês: ano' })
    expect(mes).toHaveValue('')
    expect(opcoes(mes)).toEqual(
      ['Escolha', 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto'].concat([
        'Setembro',
        'Outubro',
        'Novembro',
        'Dezembro',
      ]),
    )
    expect(ano).toHaveValue('2026')

    await userEvent.selectOptions(mes, 'Março')
    expect(aoMudar).toHaveBeenLastCalledWith('2026-03')
    await userEvent.selectOptions(ano, '2025')
    expect(aoMudar).toHaveBeenLastCalledWith('2025-03')
    await userEvent.selectOptions(mes, 'Escolha')
    expect(aoMudar).toHaveBeenLastCalledWith('')
    expect(ano).toHaveValue('2025')
  })

  it('o ano escolhido antes do mês vale quando o mês chega', async () => {
    const aoMudar = vi.fn()
    render(<Mes aoMudar={aoMudar} />)
    await userEvent.selectOptions(screen.getByLabelText('Mês: ano'), '2024')
    expect(aoMudar).not.toHaveBeenCalled()
    await userEvent.selectOptions(screen.getByLabelText('Mês'), 'Dezembro')
    expect(aoMudar).toHaveBeenLastCalledWith('2024-12')
  })

  it('não oferece mês nem ano depois do limite', async () => {
    render(<Mes max="2026-11" />)
    expect(screen.getByRole('option', { name: 'Novembro' })).toBeEnabled()
    expect(screen.getByRole('option', { name: 'Dezembro' })).toBeDisabled()
    const anos = opcoes(screen.getByLabelText('Mês: ano'))
    expect([anos[0], anos.at(-1)]).toEqual(['2026', '2000'])
    await userEvent.selectOptions(screen.getByLabelText('Mês: ano'), '2025')
    expect(screen.getByRole('option', { name: 'Dezembro' })).toBeEnabled()
  })

  it('sem limite, vai até cinco anos à frente, e mostra o valor de fora da lista', () => {
    render(<Mes inicial="1999-05" />)
    const anos = opcoes(screen.getByLabelText('Mês: ano'))
    expect([anos[0], anos.at(-1)]).toEqual(['2031', '1999'])
    expect(screen.getByLabelText('Mês')).toHaveDisplayValue('Maio')
    expect(screen.getByLabelText('Mês: ano')).toHaveValue('1999')
  })

  it('liga o aviso e o erro da API aos dois seletores', () => {
    render(<Mes aviso="Aviso" erros={['Erro da API']} />)
    for (const nome of ['Mês', 'Mês: ano']) {
      expect(screen.getByLabelText(nome)).toBeInvalid()
      expect(screen.getByLabelText(nome)).toHaveAccessibleDescription('Aviso Erro da API')
    }
  })
})

const BASE = {
  'GET /acesso/sessao/': { usuario: { ...ADMIN, tem_cargo: true } },
  'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
  ...SEM_GOOGLE,
}

function permissoes(...codigos: string[]) {
  return {
    'GET /permissoes/minhas/': {
      cargo: { id: 'ca-1', nome: 'Diretor', ativo: true },
      setores: [],
      permissoes: codigos.map((codigo) => ({ codigo, nome: codigo, origens: [] })),
    },
  }
}

const formulario = async (nome: string) => within(await screen.findByRole('form', { name: nome }))

const mudar = (campo: HTMLElement, value: string) => fireEvent.change(campo, { target: { value } })

describe('"De" depois de "Até"', () => {
  it.each([
    ['/cobrancas', 'Filtrar cobranças'],
    ['/entradas', 'Filtrar entradas'],
    ['/saidas', 'Filtrar saídas'],
    ['/lancamentos', 'Filtros'],
    ['/eventos/historico', 'Filtros'],
  ])('avisa na hora no filtro de %s', async (caminho, nome) => {
    simularApi({ ...BASE, ...permissoes() })
    abrir(caminho)
    const filtros = await formulario(nome)
    mudar(filtros.getByLabelText('De'), '2026-11-10')
    mudar(filtros.getByLabelText('Até'), '2026-11-09')
    expect(filtros.getByRole('alert')).toHaveTextContent(FIM_ANTES)
    expect(filtros.getByLabelText('Até')).toHaveAccessibleDescription(FIM_ANTES)

    // O ano ainda pela metade ("0202") não é um fim antes do início.
    mudar(filtros.getByLabelText('Até'), '0202-11-30')
    expect(filtros.queryByRole('alert')).not.toBeInTheDocument()
    mudar(filtros.getByLabelText('Até'), '2026-11-10')
    expect(filtros.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('avisa na suspensão, com a frase dela', async () => {
    simularApi({ ...BASE, ...permissoes('cobrancas.suspender') })
    abrir('/recorrencias')
    const form = await formulario('Nova suspensão')
    mudar(form.getByLabelText('Início'), '2026-11-10')
    mudar(form.getByLabelText('Fim (opcional)'), '2026-11-09')
    expect(form.getByLabelText('Fim (opcional)')).toHaveAccessibleDescription(
      'A data de fim da suspensão não pode ser anterior ao início.',
    )
  })
})

const RELATORIOS = {
  ...BASE,
  ...permissoes(),
  'GET /relatorios/tipos/': [
    { codigo: 'EXTRATO', nome: 'Extrato', formatos: ['PDF'], parametros: 'PERIODO' },
    { codigo: 'FLUXO_DE_CAIXA', nome: 'Fluxo de caixa', formatos: ['PDF'], parametros: 'MESES' },
  ],
  'GET /relatorios/pedidos/': { itens: [], tem_mais: false },
}

describe('datas no pedido de relatório', () => {
  it('limita o mês e o "De" a hoje, deixa o "Até" livre e avisa o período invertido', async () => {
    simularApi(RELATORIOS)
    abrir('/relatorios')
    const de = await screen.findByLabelText('De')
    const ate = screen.getByLabelText('Até')
    expect(screen.getByRole('option', { name: 'Dezembro' })).toBeDisabled()
    expect(de).toHaveAttribute('max', '2026-11-20')
    expect(ate).not.toHaveAttribute('max')
    mudar(de, '2026-11-10')
    mudar(ate, '2026-10-10')
    expect(screen.getByRole('alert')).toHaveTextContent(FIM_ANTES)
  })

  it('no fluxo de caixa, avisa os meses invertidos e deixa o fim passar de hoje', async () => {
    simularApi(RELATORIOS)
    abrir('/relatorios')
    await screen.findByRole('option', { name: 'Fluxo de caixa' })
    await userEvent.selectOptions(screen.getByLabelText('Relatório'), 'FLUXO_DE_CAIXA')
    await userEvent.selectOptions(screen.getByLabelText('Do mês'), 'Outubro')
    await userEvent.selectOptions(screen.getByLabelText('Até o mês'), 'Setembro')
    expect(screen.getByRole('alert')).toHaveTextContent('O mês de fim vem antes do de início.')
    expect(screen.getByLabelText('Até o mês')).toBeInvalid()
    await userEvent.selectOptions(screen.getByLabelText('Até o mês: ano'), '2027')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('mostra no campo de mês o erro da API', async () => {
    simularApi({
      ...RELATORIOS,
      'POST /relatorios/pedidos/': erro(400, 'VALIDATION_ERROR', 'x', { mes: ['Recusado pela API.'] }),
    })
    abrir('/relatorios')
    await screen.findByLabelText('De')
    await userEvent.selectOptions(screen.getByLabelText('Mês'), 'Outubro')
    await userEvent.click(screen.getByRole('button', { name: 'Pedir' }))
    await waitFor(() =>
      expect(screen.getByLabelText('Mês')).toHaveAccessibleDescription('Recusado pela API.'),
    )
  })

  it('a data escolhida conta como formulário preenchido; depois de enviada, não', async () => {
    simularApi({ ...RELATORIOS, 'POST /relatorios/pedidos/': [202, {}] })
    const endereco = abrirComEndereco('/relatorios')
    await screen.findByLabelText('De')
    await userEvent.selectOptions(screen.getByLabelText('Mês'), 'Outubro')
    await userEvent.click(screen.getByRole('link', { name: 'Preferências' }))
    const pergunta = within(await screen.findByRole('dialog', { name: 'Descartar' }))
    await userEvent.click(pergunta.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByLabelText('Mês')).toHaveDisplayValue('Outubro')

    await userEvent.click(screen.getByRole('button', { name: 'Pedir' }))
    await screen.findByText(/Pedido na fila/)
    await userEvent.click(screen.getByRole('link', { name: 'Preferências' }))
    await waitFor(() => expect(endereco()).toBe('/preferencias'))
  })

  it('trocar o relatório esvazia as datas, e sair não pergunta', async () => {
    simularApi(RELATORIOS)
    const endereco = abrirComEndereco('/relatorios')
    mudar(await screen.findByLabelText('De'), '2026-11-10')
    await userEvent.selectOptions(screen.getByLabelText('Relatório'), 'FLUXO_DE_CAIXA')
    expect(screen.getByLabelText('Do mês')).toHaveValue('')
    await userEvent.click(screen.getByRole('link', { name: 'Preferências' }))
    await waitFor(() => expect(endereco()).toBe('/preferencias'))
  })
})

describe('limites das datas nos formulários', () => {
  it('o vencimento da cobrança não oferece dia passado', async () => {
    simularApi({ ...BASE, ...permissoes('cobrancas.criar') })
    abrir('/cobrancas')
    for (const nome of ['Nova cobrança avulsa', 'Cobrança em lote']) {
      const form = await formulario(nome)
      expect(form.getByLabelText('Vencimento')).toHaveAttribute('min', '2026-11-20')
    }
  })

  it('a entrada não oferece dia futuro', async () => {
    simularApi({ ...BASE, ...permissoes('entradas.registrar') })
    abrir('/entradas')
    const form = await formulario('Registrar entrada')
    expect(form.getByLabelText('Data')).toHaveAttribute('max', '2026-11-20')
  })

  it('o evento começa de agora em diante', async () => {
    simularApi({ ...BASE, ...permissoes() })
    abrir('/eventos/novo')
    const campo = (await formulario('Propor evento')).getByLabelText('Data e hora')
    expect(campo).toHaveAttribute('type', 'datetime-local')
    expect(campo).toHaveAttribute('min', '2026-11-20T15:30')
  })

  it('a ata não oferece reunião futura', async () => {
    simularApi({ ...BASE, ...permissoes('comunicacao.registrar_atas') })
    abrir('/documentos')
    const campo = (await formulario('Registrar ata')).getByLabelText('Data da reunião')
    expect(campo).toHaveAttribute('max', '2026-11-20')
  })

  it('na recorrência anual, o mês do vencimento é escolhido pelo nome', async () => {
    const chamadas = simularApi({ ...BASE, ...permissoes('cobrancas.criar') })
    abrir('/recorrencias')
    const form = await formulario('Nova recorrência')
    await userEvent.selectOptions(form.getByLabelText('Periodicidade'), 'ANUAL')
    await userEvent.selectOptions(form.getByLabelText('Mês do vencimento'), 'Março')
    expect(form.getByLabelText('Mês do vencimento')).toHaveValue('3')
    expect(chamadas.filter((c) => c.metodo === 'POST')).toEqual([])
  })
})
