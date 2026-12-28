// O teclado começa a frase com letra maiúscula onde se escreve um texto, e não onde o que vale é o texto exato:
// acesso, chave Pix, cor, busca e senha.
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { apiFalsa } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { abrirCatalogo, apiDosCatalogos } from '@/test/catalogosFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { criarProvedores } from '@/test/provedores'
import { CampoDeCor } from '@/marca/CampoDeCor'
import { Campo, CampoDeBusca, CampoDeData } from '@/ui'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
})

const aoMudar = () => undefined
const maiuscula = (rotulo: string) => screen.getByLabelText(rotulo).props.autoCapitalize

async function mostrar(conteudo: React.ReactElement) {
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await render(<Provedores>{conteudo}</Provedores>)
}

describe('o campo de texto', () => {
  it('começa a frase com maiúscula, em uma linha ou em várias, sem trocar palavras', async () => {
    await mostrar(
      <>
        <Campo rotulo="Título" valor="" aoMudar={aoMudar} />
        <Campo rotulo="Descrição" valor="" aoMudar={aoMudar} multiline />
      </>,
    )
    for (const rotulo of ['Título', 'Descrição']) {
      expect(maiuscula(rotulo)).toBe('sentences')
      expect(screen.getByLabelText(rotulo)).toHaveProp('autoCorrect', false)
    }
  })

  it('a senha fica como foi digitada, também à vista', async () => {
    await mostrar(<Campo rotulo="Senha" valor="" aoMudar={aoMudar} segredo />)
    expect(maiuscula('Senha')).toBe('none')
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(maiuscula('Senha')).toBe('none')
  })

  it('com teclado próprio, na busca, na data e na cor, nada muda', async () => {
    await mostrar(
      <>
        <Campo rotulo="E-mail" valor="" aoMudar={aoMudar} keyboardType="email-address" />
        <Campo rotulo="Valor" valor="" aoMudar={aoMudar} keyboardType="decimal-pad" />
        <CampoDeBusca rotulo="Buscar" valor="" aoMudar={aoMudar} testID="busca" />
        <CampoDeData rotulo="Data" valor="" aoMudar={aoMudar} testID="data" />
        <CampoDeCor rotulo="Cor" valor="" vigente="#0A7D32" aoMudar={aoMudar} testID="cor" />
      </>,
    )
    for (const rotulo of ['E-mail', 'Valor', 'Buscar', 'Data', 'Cor']) expect(maiuscula(rotulo)).toBe('none')
  })
})

describe('nas telas', () => {
  it('a entrada recebe o usuário ou o e-mail como foi digitado', async () => {
    await abrirApp(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
    expect((await screen.findByTestId('entrada-identificador')).props.autoCapitalize).toBe('none')
  })

  it('a chave Pix fica exata; o nome do recebedor e a cidade começam com maiúscula', async () => {
    guardado.set('cm.token', 'cma_guardado')
    await abrirCatalogo(apiDosCatalogos(), '/chaves-pix', 'Chaves Pix')
    await screen.findByText('Nenhuma chave Pix cadastrada.')
    expect(maiuscula('Chave')).toBe('none')
    expect(maiuscula('Nome do recebedor')).toBe('sentences')
    expect(maiuscula('Cidade')).toBe('sentences')
  })

  it('a descrição de uma cobrança começa com maiúscula', async () => {
    guardado.set('cm.token', 'cma_guardado')
    await abrirApp(apiFinanceiroFalsa(rotasBaseFinanceiro()))
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/cobranca/nova'))
    expect((await screen.findByLabelText('Descrição')).props.autoCapitalize).toBe('sentences')
  })
})
