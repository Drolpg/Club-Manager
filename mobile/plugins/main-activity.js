// Acrescenta à MainActivity.kt gerada o esquecimento do aviso e do link que já foram abertos.
const INICIO = '// @aviso-ja-aberto inicio'
const FIM = '// @aviso-ja-aberto fim'

// Precisa valer antes dela: é ao criar a tela que as notificações e o expo-linking leem a intenção.
const REFERENCIA = /^[ \t]*super\.onCreate\(null\)[ \t\r]*$/gm

const TRECHO = `    ${INICIO}
    // Quando o Android encerra o app e a pessoa volta a ele, a tela recebe de novo a intenção que a criou. O
    // aviso ou o link dela já foi aberto: sem os dados dele, o app abre no Início. Um toque novo chega
    // depois, em outra intenção.
    val pelosRecentes =
      (intent?.flags ?: 0) and android.content.Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
    if (savedInstanceState != null || pelosRecentes) {
      intent?.replaceExtras(null as Bundle?)
      intent?.data = null
    }
    ${FIM}
`

const TRECHO_ANTERIOR = new RegExp(`^[ \\t]*${INICIO}[^]*?${FIM}[ \\t\\r]*\\n?`, 'gm')

function comAvisoAbertoUmaVez(conteudo) {
  const original = conteudo.replace(TRECHO_ANTERIOR, '')
  const achadas = original.match(REFERENCIA)?.length ?? 0
  if (achadas !== 1) {
    throw new Error(
      `MainActivity.kt: esperava uma linha "super.onCreate(null)" e achei ${achadas}. ` +
        'O arquivo gerado pelo Expo mudou: ajuste mobile/plugins/main-activity.js. ' +
        'Sem isso, voltar ao app pelos recentes abre de novo o último aviso ou link tocado.',
    )
  }
  return original.replace(REFERENCIA, (linha) => TRECHO + linha)
}

// O React Native só conta a letra nova ao JavaScript quando a pessoa volta ao app. Com o app à vista, este
// trecho pede a mesma conferência, depois de o Android refazer as medidas da tela com a letra nova.
const INICIO_DA_LETRA = '// @letra-avisada inicio'
const FIM_DA_LETRA = '// @letra-avisada fim'
const CLASSE = /^class MainActivity : ReactActivity\(\) \{[ \t\r]*$/gm

const TRECHO_DA_LETRA = `
  ${INICIO_DA_LETRA}
  private var letraAvisada = 0f

  override fun onConfigurationChanged(newConfig: android.content.res.Configuration) {
    super.onConfigurationChanged(newConfig)
    if (newConfig.fontScale == letraAvisada) return
    letraAvisada = newConfig.fontScale
    // Na fila, isto fica depois da medida que a linha de cima acabou de pedir.
    window.decorView.post {
      val dimensoes = reactHost?.currentReactContext?.getNativeModule("DeviceInfo")
      (dimensoes as? com.facebook.react.bridge.LifecycleEventListener)?.onHostResume()
    }
  }
  ${FIM_DA_LETRA}`

const TRECHO_ANTERIOR_DA_LETRA = new RegExp(`\\n[ \\t]*${INICIO_DA_LETRA}[^]*?${FIM_DA_LETRA}`, 'g')

function comLetraAvisada(conteudo) {
  const original = conteudo.replace(TRECHO_ANTERIOR_DA_LETRA, '')
  const achadas = original.match(CLASSE)?.length ?? 0
  if (achadas !== 1 || original.includes('onConfigurationChanged')) {
    throw new Error(
      `MainActivity.kt: esperava uma linha "class MainActivity : ReactActivity() {" e achei ${achadas}, ou ` +
        'o arquivo já tem onConfigurationChanged. O que o Expo gera mudou: ajuste ' +
        'mobile/plugins/main-activity.js. Sem isso, a letra mudada com o app à vista deixa textos cortados.',
    )
  }
  return original.replace(CLASSE, (linha) => linha + TRECHO_DA_LETRA)
}

// Enquanto o JavaScript não está pronto, o expo-notifications guarda só o primeiro aviso tocado e descarta os
// seguintes (NotificationManager.onNotificationResponseFromExtras). Um ouvinte que se diz atendido esvazia a
// espera, e o aviso novo passa a ser o primeiro. Com o app já pronto, a espera está vazia e nada muda.
const INICIO_DO_ULTIMO = '// @ultimo-aviso-tocado inicio'
const FIM_DO_ULTIMO = '// @ultimo-aviso-tocado fim'
const PACOTE = 'expo.modules.notifications.notifications'

const TRECHO_DO_ULTIMO = `
  ${INICIO_DO_ULTIMO}
  override fun onNewIntent(intent: android.content.Intent) {
    // A mesma marca que o Expo usa para reconhecer um aviso do Firebase.
    if (intent.hasExtra("google.message_id")) {
      val atendido = object : ${PACOTE}.interfaces.NotificationListener {
        override fun onNotificationResponseIntentReceived(extras: Bundle): Boolean = true
      }
      ${PACOTE}.NotificationManager.addListener(atendido)
      ${PACOTE}.NotificationManager.removeListener(atendido)
    }
    super.onNewIntent(intent)
  }
  ${FIM_DO_ULTIMO}`

const TRECHO_ANTERIOR_DO_ULTIMO = new RegExp(`\\n[ \\t]*${INICIO_DO_ULTIMO}[^]*?${FIM_DO_ULTIMO}`, 'g')

function comUltimoAvisoTocado(conteudo) {
  const original = conteudo.replace(TRECHO_ANTERIOR_DO_ULTIMO, '')
  const achadas = original.match(CLASSE)?.length ?? 0
  if (achadas !== 1 || original.includes('onNewIntent')) {
    throw new Error(
      `MainActivity.kt: esperava uma linha "class MainActivity : ReactActivity() {" e achei ${achadas}, ou ` +
        'o arquivo já tem onNewIntent. O que o Expo gera mudou: ajuste mobile/plugins/main-activity.js. ' +
        'Sem isso, o segundo aviso tocado durante a abertura abre o item do primeiro.',
    )
  }
  return original.replace(CLASSE, (linha) => linha + TRECHO_DO_ULTIMO)
}

module.exports = { comAvisoAbertoUmaVez, comLetraAvisada, comUltimoAvisoTocado }
