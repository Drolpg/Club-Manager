import configuracaoDoApp from '../app.config'
import { comFonteSemRecriar } from './fonte-sem-recriar'

// Estes testes conferem o manifesto gerado. Que o digitado continua na tela só se prova no aparelho.
type Manifesto = Parameters<typeof comFonteSemRecriar>[0]

const manifesto = (configChanges?: string, nome = '.MainActivity'): Manifesto => ({
  manifest: {
    application: [
      {
        $: { 'android:name': '.MainApplication' },
        activity: [
          { $: { 'android:name': nome, ...(configChanges && { 'android:configChanges': configChanges }) } },
        ],
      },
    ],
  },
})
const lido = (m: Manifesto) => m.manifest.application?.[0]?.activity?.[0]?.$['android:configChanges']

describe('plugin que não recria a tela ao mudar a letra', () => {
  it('está na configuração do app', () => {
    expect(configuracaoDoApp().plugins).toContain('./plugins/fonte-sem-recriar')
  })

  it('acrescenta fontScale ao que o Expo já declara', () => {
    expect(lido(comFonteSemRecriar(manifesto('keyboard|uiMode')))).toBe('keyboard|uiMode|fontScale')
  })

  it('aplicado de novo, não repete', () => {
    expect(lido(comFonteSemRecriar(manifesto('keyboard|fontScale')))).toBe('keyboard|fontScale')
  })

  it('falha com mensagem clara se o manifesto gerado mudar', () => {
    for (const mudado of [manifesto(), manifesto('keyboard', '.OutraActivity'), { manifest: {} }]) {
      expect(() => comFonteSemRecriar(mudado)).toThrow(/AndroidManifest\.xml.*MainActivity.*letra/s)
    }
  })
})
