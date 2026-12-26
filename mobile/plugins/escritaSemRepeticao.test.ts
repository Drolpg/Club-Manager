import configuracaoDoApp from '../app.config'
import { comEscritaSemRepeticao } from './main-application'

// Estes testes conferem o texto gerado. O comportamento nativo (nenhum reenvio) só se prova no aparelho.
// O trecho que importa do MainApplication.kt que o Expo SDK 58 gera.
const GERADO = `package app.clubmanager

import android.app.Application

class MainApplication : Application(), ReactApplication {

  override fun onCreate() {
    super.onCreate()
    DefaultNewArchitectureEntryPoint.releaseLevel = ReleaseLevel.STABLE
    loadReactNative(this)
    ApplicationLifecycleDispatcher.onApplicationCreate(this)
  }
}
`

function vezes(texto: string, trecho: string): number {
  return texto.split(trecho).length - 1
}

describe('plugin da escrita sem repetição', () => {
  const novo = comEscritaSemRepeticao(GERADO)

  it('está na configuração do app', () => {
    expect(configuracaoDoApp().plugins).toContain('./plugins/escrita-sem-repeticao')
  })

  it('instala a fábrica uma vez, antes de o React Native iniciar', () => {
    expect(vezes(novo, 'OkHttpClientProvider.setOkHttpClientFactory')).toBe(1)
    expect(vezes(novo, 'loadReactNative(this)')).toBe(1)
    expect(novo.indexOf('setOkHttpClientFactory')).toBeGreaterThan(novo.indexOf('super.onCreate()'))
    expect(novo.indexOf('setOkHttpClientFactory')).toBeLessThan(novo.indexOf('loadReactNative(this)'))
  })

  it('parte do cliente do React Native, com cookies e cache, e põe os prazos e o interceptador', () => {
    expect(novo.replace(/\s+/g, '')).toContain(
      'OkHttpClientProvider.createClientBuilder(this)' +
        '.connectTimeout(15,java.util.concurrent.TimeUnit.SECONDS)' +
        '.readTimeout(60,java.util.concurrent.TimeUnit.SECONDS)' +
        '.writeTimeout(60,java.util.concurrent.TimeUnit.SECONDS)' +
        '.addInterceptor(EscritaSemRepeticao).build()',
    )
  })

  it('não limita o pedido inteiro: um arquivo grande que continua andando não é cortado', () => {
    expect(novo).not.toContain('callTimeout')
  })

  it('só deixa de fora a leitura e marca o corpo de toda escrita como de uso único', () => {
    const leitura = 'if (pedido.method == "GET" || pedido.method == "HEAD") return chain.proceed(pedido)'
    expect(novo).toContain(leitura)
    expect(novo).toContain('.method(pedido.method, CorpoDeUsoUnico(pedido.body))')
    expect(novo).toContain('override fun isOneShot(): Boolean = true')
  })

  it('aceita a escrita sem corpo, que passa a ter um corpo vazio', () => {
    expect(novo).toContain('private class CorpoDeUsoUnico(private val corpo: okhttp3.RequestBody?)')
    expect(novo).toContain('override fun contentLength(): Long = corpo?.contentLength() ?: 0L')
  })

  it('mantém todas as linhas do arquivo gerado, na mesma ordem', () => {
    const linhas = novo.split('\n')
    let posicao = -1
    for (const linha of GERADO.trimEnd().split('\n')) {
      posicao = linhas.indexOf(linha, posicao + 1)
      expect({ linha, achada: posicao >= 0 }).toEqual({ linha, achada: true })
    }
  })

  it('aplicado de novo, não muda nada', () => {
    expect(comEscritaSemRepeticao(novo)).toBe(novo)
  })

  it('troca o trecho de uma versão anterior do plugin', () => {
    const anterior = novo.replace('override fun isOneShot(): Boolean = true', '// versão antiga')
    expect(comEscritaSemRepeticao(anterior)).toBe(novo)
  })

  it('aceita o arquivo com quebra de linha do Windows', () => {
    expect(vezes(comEscritaSemRepeticao(GERADO.replace(/\n/g, '\r\n')), 'setOkHttpClientFactory')).toBe(1)
  })

  it('falha com mensagem clara se o Expo mudar a linha de referência', () => {
    const mensagem = /MainApplication\.kt.*loadReactNative\(this\).*escrita/s
    const semLinha = GERADO.replace('loadReactNative(this)', 'iniciar(this)')
    const comentada = GERADO.replace('    loadReactNative', '    // loadReactNative')
    const repetida = `${GERADO}\n    loadReactNative(this)\n`
    for (const texto of [semLinha, comentada, repetida]) {
      expect(() => comEscritaSemRepeticao(texto)).toThrow(mensagem)
    }
  })
})
