import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import * as google from '@/sessao/google'
import { useSessao } from '@/sessao/ProvedorDeSessao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Escudo, Tela, Texto } from '@/ui'

export default function Entrar() {
  const api = useApi()
  const { nomeDoClube } = useMarca()
  const { aviso, entrarComSenha, entrarComGoogle } = useSessao()
  const [identificador, definirIdentificador] = useState('')
  const [senha, definirSenha] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const [enviando, definirEnviando] = useState(false)
  const [googleNoAparelho, definirGoogleNoAparelho] = useState(false)
  // Sem rede, os botões que dependem da API ficam bloqueados até a rede voltar.
  const conectado = useConectado()
  const bloqueado = enviando || !conectado

  const configuracao = useQuery({
    queryKey: ['configuracao'],
    queryFn: () => resultado(api.aberta.GET('/api/v1/acesso/configuracao/')),
  })
  const clientIdDoGoogle = configuracao.data?.google_client_id ?? null

  // Sem client id na API (como no site) ou sem o Google no aparelho, o botão não aparece.
  useEffect(() => {
    if (!clientIdDoGoogle) return
    google.configurar(clientIdDoGoogle)
    void google.disponivel().then(definirGoogleNoAparelho)
  }, [clientIdDoGoogle])

  async function tentar(pedido: () => Promise<unknown>) {
    definirErro(null)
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
          <Botao
            rotulo={TEXTOS.botaoEntrar}
            aoTocar={() => void tentar(() => entrarComSenha(identificador, senha))}
            desabilitado={bloqueado}
            testID="entrada-botao-entrar"
          />
          {clientIdDoGoogle && googleNoAparelho && (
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
          {/* Não fala com a API: fica ativo sem rede. */}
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
