import configuracaoDoApp from '../app.config'
import { comUltimoAvisoTocado } from './main-activity'

// Estes testes conferem o texto gerado. Que o segundo aviso abre o item dele só se prova no aparelho.
const GERADO = `package app.clubmanager

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
  }
}
`

describe('plugin do último aviso tocado', () => {
  const novo = comUltimoAvisoTocado(GERADO)

  it('está na configuração do app', () => {
    expect(configuracaoDoApp().plugins).toContain('./plugins/ultimo-aviso-tocado')
  })

  it('só com um aviso novo, esvazia a espera antes de o Expo guardar o toque', () => {
    expect(novo).toContain('override fun onNewIntent(intent: android.content.Intent)')
    const condicao = novo.indexOf('if (intent.hasExtra("google.message_id"))')
    const esvazia = novo.indexOf('NotificationManager.addListener(')
    const retira = novo.indexOf('NotificationManager.removeListener(')
    const entrega = novo.indexOf('super.onNewIntent(intent)')
    expect(condicao).toBeGreaterThan(0)
    expect(esvazia).toBeGreaterThan(condicao)
    expect(retira).toBeGreaterThan(esvazia)
    expect(entrega).toBeGreaterThan(retira)
  })

  it('mantém as linhas geradas e, aplicado de novo, não muda nada', () => {
    for (const linha of GERADO.trim().split('\n')) expect(novo).toContain(linha)
    expect(comUltimoAvisoTocado(novo)).toBe(novo)
  })

  it('falha com mensagem clara se o arquivo gerado mudar', () => {
    const jaTem = GERADO.replace('  override', '  override fun onNewIntent(i: Intent) {}\n  override')
    for (const texto of [GERADO.replace('ReactActivity()', 'Outra()'), jaTem]) {
      expect(() => comUltimoAvisoTocado(texto)).toThrow(/MainActivity\.kt.*onNewIntent.*segundo aviso/s)
    }
  })
})
