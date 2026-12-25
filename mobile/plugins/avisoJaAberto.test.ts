import configuracaoDoApp from '../app.config'
import { comAvisoAbertoUmaVez } from './main-activity'

// Estes testes conferem o texto gerado. Que o aviso não reabre pelos recentes só se prova no aparelho.
const GERADO = `package app.clubmanager

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    SplashScreenManager.registerOnActivity(this)
    super.onCreate(null)
  }
}
`

describe('plugin do aviso aberto uma vez', () => {
  const novo = comAvisoAbertoUmaVez(GERADO)

  it('está na configuração do app', () => {
    expect(configuracaoDoApp().plugins).toContain('./plugins/aviso-ja-aberto')
  })

  it('tira os dados do aviso antes de as notificações os lerem, só na tela que volta', () => {
    expect(novo.replace(/\s+/g, '')).toContain(
      'if(savedInstanceState!=null||pelosRecentes){intent?.replaceExtras(nullasBundle?)}',
    )
    expect(novo).toContain('android.content.Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY')
    expect(novo.indexOf('replaceExtras')).toBeLessThan(novo.indexOf('super.onCreate(null)'))
  })

  it('mantém as linhas geradas e, aplicado de novo, não muda nada', () => {
    for (const linha of GERADO.trim().split('\n')) expect(novo).toContain(linha)
    expect(comAvisoAbertoUmaVez(novo)).toBe(novo)
  })

  it('falha com mensagem clara se o Expo mudar a linha de referência', () => {
    for (const texto of [GERADO.replace('super.onCreate(null)', 'super.onCreate(x)'), GERADO + GERADO]) {
      expect(() => comAvisoAbertoUmaVez(texto)).toThrow(/MainActivity\.kt.*super\.onCreate\(null\).*aviso/s)
    }
  })
})
