// Acrescenta à MainActivity.kt gerada o esquecimento do aviso que já foi aberto.
const INICIO = '// @aviso-ja-aberto inicio'
const FIM = '// @aviso-ja-aberto fim'

// Precisa valer antes dela: é ao criar a tela que as notificações leem a intenção.
const REFERENCIA = /^[ \t]*super\.onCreate\(null\)[ \t\r]*$/gm

const TRECHO = `    ${INICIO}
    // Quando o Android encerra o app e a pessoa volta a ele, a tela recebe de novo a intenção que a criou. Se
    // foi o toque num aviso, ele já foi aberto: sem os dados dele, o app abre no Início.
    val pelosRecentes =
      (intent?.flags ?: 0) and android.content.Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
    if (savedInstanceState != null || pelosRecentes) {
      intent?.replaceExtras(null as Bundle?)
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
        'Sem isso, voltar ao app pelos recentes abre de novo o último aviso tocado.',
    )
  }
  return original.replace(REFERENCIA, (linha) => TRECHO + linha)
}

module.exports = { comAvisoAbertoUmaVez }
