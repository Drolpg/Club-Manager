import configuracaoDoApp from '../app.config'
import { comFonteSemRecriar } from './fonte-sem-recriar'
import { comAvisoAbertoUmaVez, comLetraAvisada } from './main-activity'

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

const TELA = `package app.clubmanager

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
  }
}
`

// O React Native só conta a letra nova ao JavaScript quando a pessoa volta ao app.
describe('trecho que avisa da letra nova com o app à vista', () => {
  const novo = comLetraAvisada(TELA)
  const junto = novo.replace(/\s+/g, '')

  it('avisa depois de o Android refazer as medidas, e só quando a letra muda', () => {
    expect(junto).toContain('overridefunonConfigurationChanged(newConfig:android.content.res.Configuration){')
    const ordem = [
      'super.onConfigurationChanged(newConfig)',
      'if(newConfig.fontScale==letraAvisada)return',
      'window.decorView.post{',
      'getNativeModule("DeviceInfo")',
      'LifecycleEventListener)?.onHostResume()',
    ].map((trecho) => junto.indexOf(trecho))
    expect(ordem).not.toContain(-1)
    expect(ordem).toEqual([...ordem].sort((a, b) => a - b))
  })

  it('mantém as linhas geradas, convive com o do aviso e, aplicado de novo, não muda nada', () => {
    for (const linha of TELA.trim().split('\n')) expect(novo).toContain(linha)
    expect(comLetraAvisada(novo)).toBe(novo)
    const osDois = comAvisoAbertoUmaVez(novo)
    expect(osDois).toContain('onConfigurationChanged')
    expect(osDois).toContain('replaceExtras')
    expect(comLetraAvisada(osDois)).toBe(osDois)
  })

  it('falha com mensagem clara se o Expo mudar a classe ou já tratar a mudança', () => {
    for (const texto of [TELA.replace('ReactActivity()', 'Outra()'), TELA + TELA]) {
      expect(() => comLetraAvisada(texto)).toThrow(/MainActivity\.kt.*class MainActivity.*letra/s)
    }
    const jaTrata = TELA.replace(/^}$/m, '  override fun onConfigurationChanged() {}\n}')
    expect(() => comLetraAvisada(jaTrata)).toThrow(/onConfigurationChanged/)
  })
})
