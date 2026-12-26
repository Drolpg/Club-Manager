import * as Linking from 'expo-linking'

import { redirectSystemPath } from '@/app/+native-intent'
import { definirLinks, ultimoLink } from '@/test/linksFalsos'

import { abriuPorLinkMaisNovo } from './abertura'

const LINK = 'clubmanager://cobranca/1'
const OUTRO = 'clubmanager://cobranca/2'
const RAIZ = 'clubmanager:///'

const abrir = (path: string) => redirectSystemPath({ path, initial: true })

afterEach(() => {
  jest.restoreAllMocks()
})

describe('endereço que vem do sistema', () => {
  it('sem link recebido, vale o que o roteador leu', async () => {
    definirLinks({ daIntencao: null, ultimo: null })
    expect(abrir(RAIZ)).toBe(RAIZ)
    expect(await abriuPorLinkMaisNovo()).toBe(false)
  })

  it('o link da própria intenção abre, mas não é mais novo que um push', async () => {
    definirLinks({ daIntencao: LINK, ultimo: LINK })
    expect(abrir(LINK)).toBe(LINK)
    expect(await abriuPorLinkMaisNovo()).toBe(false)
    expect(ultimoLink()).toBeNull()
  })

  it('o link que chegou depois da intenção abre no lugar dela, e só nessa abertura', async () => {
    definirLinks({ daIntencao: OUTRO, ultimo: LINK })
    expect(abrir(OUTRO)).toBe(LINK)
    expect(await abriuPorLinkMaisNovo()).toBe(true)

    expect(abrir(RAIZ)).toBe(RAIZ)
    expect(await abriuPorLinkMaisNovo()).toBe(false)
  })

  it('com a intenção ilegível, o link abre e não descarta o push', async () => {
    definirLinks({ daIntencao: null, ultimo: LINK })
    jest.spyOn(Linking, 'getInitialURL').mockRejectedValue(new Error('sem a intenção'))
    expect(abrir(RAIZ)).toBe(LINK)
    expect(await abriuPorLinkMaisNovo()).toBe(false)
  })

  it('com o app aberto, segue o link recebido e não o deixa para a próxima abertura', () => {
    definirLinks({ daIntencao: null, ultimo: LINK })
    expect(redirectSystemPath({ path: LINK, initial: false })).toBe(LINK)
    expect(abrir(RAIZ)).toBe(RAIZ)
  })

  it('o endereço que lança o build de desenvolvimento não é um link da pessoa', async () => {
    definirLinks({
      daIntencao: null,
      ultimo: 'clubmanager://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081',
    })
    expect(abrir(RAIZ)).toBe(RAIZ)
    expect(await abriuPorLinkMaisNovo()).toBe(false)
  })
})
