import { router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native'

import { useGoogleDisponivel } from '@/acesso/googleDisponivel'
import { Reenvio } from '@/acesso/Reenvio'
import { ErroDaApi } from '@/api/erros'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { useBloqueioDeCaptura } from '@/seguranca/captura'
import { useSessao } from '@/sessao/ProvedorDeSessao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Escudo, Tela, Texto } from '@/ui'

export default function Entrar() {
  useBloqueioDeCaptura('entrar')
  const { nomeDoClube } = useMarca()
  const { aviso, entrarComSenha, entrarComGoogle } = useSessao()
  const [identificador, definirIdentificador] = useState('')
  const [senha, definirSenha] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const [enviando, definirEnviando] = useState(false)
  // Cada tentativa de entrar recomeça o reenvio da verificação.
  const [tentativa, definirTentativa] = useState(0)
  // Sem rede, os botões que dependem da API ficam bloqueados até a rede voltar.
  const conectado = useConectado()
  const bloqueado = enviando || !conectado

  // Sem client id na API (como no site) ou sem o Google no aparelho, o botão não aparece.
  const googleDisponivel = useGoogleDisponivel()

  async function tentar(pedido: () => Promise<unknown>) {
    definirErro(null)
    definirTentativa((atual) => atual + 1)
    definirEnviando(true)
    try {
      await pedido()
      // A senha não fica no estado da tela depois de entrar.
      definirSenha('')
    } catch (falha) {
      definirErro(falha)
    } finally {
      definirEnviando(false)
    }
  }

  const campos = errosPorCampo(erro)
  const faltaVerificar = erro instanceof ErroDaApi && erro.codigo === 'EMAIL_NAO_VERIFICADO'

  return (
    <Tela>
      <KeyboardAvoidingView behavior="height" style={estilos.flex}>
        <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
          <View style={estilos.marca}>
            <Escudo tamanho={72} />
            <Texto variante="destaque">{nomeDoClube}</Texto>
            <Texto variante="suave">{TEXTOS.acessoSoPorConvite}</Texto>
          </View>
          {aviso && (
            <Texto variante="erro" testID="entrada-aviso" accessibilityRole="alert">
              {aviso}
            </Texto>
          )}
          <View style={estilos.grupo}>
            <Texto variante="titulo" accessibilityRole="header">
              {TEXTOS.entrarTitulo}
            </Texto>
            <Texto variante="suave">{TEXTOS.entrarSubtitulo}</Texto>
          </View>
          <Campo
            rotulo={TEXTOS.campoIdentificador}
            valor={identificador}
            aoMudar={definirIdentificador}
            autoComplete="username"
            erros={campos.identificador}
            testID="entrada-identificador"
          />
          <Campo
            rotulo={TEXTOS.campoSenha}
            valor={senha}
            aoMudar={definirSenha}
            segredo
            autoComplete="current-password"
            erros={campos.senha}
            testID="entrada-senha"
          />
          {erro !== null && (
            <Texto variante="erro" testID="entrada-erro" accessibilityRole="alert">
              {mensagemDoErro(erro)}
            </Texto>
          )}
          {faltaVerificar && (
            <Reenvio
              key={tentativa}
              identificador={identificador}
              rotulo={TEXTOS.reenviarLinkDeVerificacao}
              testID="entrada-reenviar-verificacao"
            />
          )}
          <Botao
            rotulo={TEXTOS.botaoEntrar}
            aoTocar={() => void tentar(() => entrarComSenha(identificador, senha))}
            desabilitado={bloqueado}
            testID="entrada-botao-entrar"
          />
          {googleDisponivel && (
            <>
              <Texto variante="suave" style={estilos.divisor}>
                {TEXTOS.divisor}
              </Texto>
              <Botao
                rotulo={TEXTOS.botaoGoogle}
                variante="secundario"
                aoTocar={() => void tentar(entrarComGoogle)}
                desabilitado={bloqueado}
                testID="entrada-botao-google"
              />
            </>
          )}
          {/* Não falam com a API: ficam ativos sem rede. */}
          <Botao
            rotulo={TEXTOS.esqueciASenha}
            variante="secundario"
            aoTocar={() => router.push('/recuperar-senha')}
            testID="entrada-botao-esqueci"
          />
          <Botao
            rotulo={TEXTOS.tenhoUmConvite}
            variante="secundario"
            aoTocar={() => router.push('/abrir-link')}
            testID="entrada-botao-convite"
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  conteudo: { padding: 24, gap: 16 },
  marca: { alignItems: 'center', gap: 8, paddingVertical: 16 },
  grupo: { gap: 4 },
  divisor: { textAlign: 'center' },
})
