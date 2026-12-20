import { fireEvent, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { abrirCatalogo, apiDosCatalogos } from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { TELAS, type TelaDoCatalogo } from '@/test/telasDosCatalogos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

type Elemento = { props: Record<string, unknown> }

function conferirAlvo(elemento: Elemento) {
  const bruto = elemento.props.style
  const estilo = typeof bruto === 'function' ? bruto({ pressed: false }) : bruto
  const plano = StyleSheet.flatten(estilo as never) as { minHeight?: number }
  expect(plano.minHeight).toBeGreaterThanOrEqual(44)
  expect(String(elemento.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
}

const conferirPapel = (papel: 'button' | 'radio' | 'checkbox') => {
  for (const elemento of screen.queryAllByRole(papel)) conferirAlvo(elemento)
}

// Só os textos da tela: a árvore também traz os da biblioteca de navegação, que este app não desenha.
const acompanhamAFonte = (...textos: (string | RegExp)[]) => {
  for (const texto of textos) {
    for (const elemento of screen.getAllByText(texto)) {
      expect(elemento.props.allowFontScaling).not.toBe(false)
    }
  }
}

async function abrir(tela: TelaDoCatalogo) {
  await abrirCatalogo(apiDosCatalogos({ [tela.lista]: tela.itens }), tela.rota, tela.titulo)
  await screen.findByText(tela.carregado)
}

describe('acessibilidade dos catálogos (RNF-21)', () => {
  it.each(TELAS)('em "$nome", há cabeçalhos, alvos com nome e a situação escrita', async (tela) => {
    await abrir(tela)
    for (const nome of tela.cabecalhos) expect(screen.getByRole('header', { name: nome })).toBeOnTheScreen()
    for (const nome of ['Voltar', ...tela.escritas, tela.editar]) {
      expect(screen.getAllByRole('button', { name: nome }).length).toBeGreaterThan(0)
    }
    expect(screen.getByText(tela.situacaoInativa)).toBeOnTheScreen()
    conferirPapel('button')
    conferirPapel('radio')
    conferirPapel('checkbox')
    acompanhamAFonte(...tela.cabecalhos, tela.situacaoInativa, tela.carregado)

    await fireEvent.press(screen.getAllByRole('button', { name: tela.editar })[0]!)
    conferirAlvo(screen.getByRole('button', { name: tela.salvar }))
    conferirAlvo(screen.getByRole('button', { name: 'Cancelar' }))
    acompanhamAFonte(tela.salvar, 'Cancelar')
  })

  it('os campos têm nome e altura mínima de toque', async () => {
    await abrir(TELAS[4]!)
    for (const nome of ['Chave', 'Nome do recebedor', 'Cidade']) {
      const plano = StyleSheet.flatten(screen.getByLabelText(nome).props.style as never) as {
        minHeight?: number
      }
      expect(plano.minHeight).toBeGreaterThanOrEqual(44)
    }
  })

  it('o aviso de LGPD é um alerta e cada tipo de chave é uma escolha com nome', async () => {
    await abrir(TELAS[4]!)
    await fireEvent.press(screen.getByRole('button', { name: 'Tipo da chave, E-mail' }))
    conferirPapel('radio')
    await fireEvent.press(screen.getByRole('radio', { name: 'CPF' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/^Atenção \(LGPD\)/)
    acompanhamAFonte(/^Atenção \(LGPD\)/, 'Chave', 'Nome do recebedor', 'Cidade')
  })

  it('a natureza da categoria é escolha única, com o estado dito além da cor', async () => {
    await abrir(TELAS[1]!)
    expect(screen.getByRole('radio', { name: 'Entrada' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Saída' })).not.toBeChecked()
    conferirPapel('radio')
  })
})
