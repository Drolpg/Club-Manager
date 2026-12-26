// Acrescenta ao MainApplication.kt gerado a fábrica do cliente HTTP em que nenhuma escrita é reenviada e todo
// pedido tem prazo. O React Native não põe prazo nenhum: com a rede presa, a tela esperaria para sempre. O de
// leitura e o de escrita contam o tempo parado, e não o total: um arquivo grande que anda não é cortado.
const INICIO = '// @escrita-sem-repeticao inicio'
const FIM = '// @escrita-sem-repeticao fim'

// Precisa valer antes de o React Native iniciar: cada módulo cria o seu cliente pela fábrica uma vez só.
const REFERENCIA = /^[ \t]*loadReactNative\(this\)[ \t\r]*$/gm

const FABRICA = `    ${INICIO}
    com.facebook.react.modules.network.OkHttpClientProvider.setOkHttpClientFactory(
      com.facebook.react.modules.network.OkHttpClientFactory {
        com.facebook.react.modules.network.OkHttpClientProvider.createClientBuilder(this)
          .connectTimeout(15, java.util.concurrent.TimeUnit.SECONDS)
          .readTimeout(60, java.util.concurrent.TimeUnit.SECONDS)
          .writeTimeout(60, java.util.concurrent.TimeUnit.SECONDS)
          .addInterceptor(EscritaSemRepeticao)
          .build()
      }
    )
    ${FIM}
`

const CLASSES = `${INICIO}
// O OkHttp reenvia sozinho o pedido quando a conexão cai antes da resposta, e em alguns redirecionamentos e
// respostas 408, 421 e 503. Um corpo de uso único impede todos esses reenvios. A escrita sem corpo ganha um
// corpo vazio, porque só o corpo pode ser marcado.
private object EscritaSemRepeticao : okhttp3.Interceptor {
  override fun intercept(chain: okhttp3.Interceptor.Chain): okhttp3.Response {
    val pedido = chain.request()
    if (pedido.method == "GET" || pedido.method == "HEAD") return chain.proceed(pedido)
    return chain.proceed(
      pedido.newBuilder()
        .method(pedido.method, CorpoDeUsoUnico(pedido.body))
        .build()
    )
  }
}

private class CorpoDeUsoUnico(private val corpo: okhttp3.RequestBody?) : okhttp3.RequestBody() {
  override fun contentType(): okhttp3.MediaType? = corpo?.contentType()

  override fun contentLength(): Long = corpo?.contentLength() ?: 0L

  override fun isDuplex(): Boolean = corpo?.isDuplex() ?: false

  override fun isOneShot(): Boolean = true

  override fun writeTo(sink: okio.BufferedSink) {
    corpo?.writeTo(sink)
  }
}
${FIM}
`

const TRECHO_ANTERIOR = new RegExp(`^[ \\t]*${INICIO}[^]*?${FIM}[ \\t\\r]*\\n?`, 'gm')

function comEscritaSemRepeticao(conteudo) {
  const original = conteudo.replace(TRECHO_ANTERIOR, '')
  const achadas = original.match(REFERENCIA)?.length ?? 0
  if (achadas !== 1) {
    throw new Error(
      `MainApplication.kt: esperava uma linha "loadReactNative(this)" e achei ${achadas}. ` +
        'O arquivo gerado pelo Expo mudou: ajuste mobile/plugins/main-application.js. ' +
        'Sem isso, uma escrita pode ser gravada mais de uma vez quando a conexão cai.',
    )
  }
  const comFabrica = original.replace(REFERENCIA, (linha) => FABRICA + linha)
  return `${comFabrica.trimEnd()}\n\n${CLASSES}`
}

module.exports = { comEscritaSemRepeticao }
