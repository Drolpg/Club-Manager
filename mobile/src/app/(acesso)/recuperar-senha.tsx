import { router } from 'expo-router'
import { useState } from 'react'

import { recuperarSenha } from '@/acesso/chamadas'
import { voltar } from '@/acesso/navegacao'
import { TelaDoFluxo } from '@/acesso/TelaDoFluxo'
import { useApi } from '@/api/ProvedorDaApi'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Texto } from '@/ui'

type Resposta = { tipo: 'feita' } | { tipo: 'erro'; erro: unknown }

// Toda resposta da API mostra a mesma frase, exista ou não a conta; só a falta de rede, o limite e o erro do
// servidor mostram outro texto, que não fala da conta (RN-025).
export default function RecuperarSenha() {
  const api = useApi()
  const conectado = useConectado()
  const [email, definirEmail] = useState('')
  const [enviando, definirEnviando] = useState(false)
  const [resposta, definirResposta] = useState<Resposta | null>(null)

  async function enviar() {
    definirResposta(null)
    definirEnviando(true)
    try {
      await recuperarSenha(api, email)
      definirResposta({ tipo: 'feita' })
    } catch (erro) {
      definirResposta({ tipo: 'erro', erro })
    } finally {
      definirEnviando(false)
    }
  }

  const erro = resposta?.tipo === 'erro' ? resposta.erro : null
  const campos = errosPorCampo(erro)

  return (
    <TelaDoFluxo titulo={TEXTOS.recuperarTitulo}>
      <Campo
        rotulo={TEXTOS.rotuloEmail}
        valor={email}
        aoMudar={definirEmail}
        autoComplete="email"
        keyboardType="email-address"
        erros={campos.email}
        testID="recuperar-email"
      />
      {resposta?.tipo === 'erro' && (
        <Texto variante="erro" accessibilityRole="alert" testID="recuperar-erro">
          {mensagemDoErro(resposta.erro)}
        </Texto>
      )}
      <Botao
        rotulo={TEXTOS.enviarInstrucoes}
        aoTocar={() => void enviar()}
        desabilitado={enviando || !conectado}
        testID="recuperar-enviar"
      />
      {resposta?.tipo === 'feita' && (
        <>
          <Texto accessibilityRole="alert">{TEXTOS.recuperacaoFeita}</Texto>
          {/* Não fala com a API: fica ativo sem rede. */}
          <Botao
            rotulo={TEXTOS.colarLinkRecebido}
            variante="secundario"
            aoTocar={() => router.push('/abrir-link')}
            testID="recuperar-colar-link"
          />
        </>
      )}
      <Botao rotulo={TEXTOS.voltar} variante="secundario" aoTocar={voltar} testID="recuperar-voltar" />
    </TelaDoFluxo>
  )
}
