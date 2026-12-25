import { Redirect, router } from 'expo-router'
import { useState } from 'react'

import { redefinirSenha, tokenRecusado } from '@/acesso/chamadas'
import { useFluxo, useTokenDo } from '@/acesso/fluxo'
import { levarAEntrada } from '@/acesso/navegacao'
import { TelaDoFluxo } from '@/acesso/TelaDoFluxo'
import { useApi } from '@/api/ProvedorDaApi'
import { useConectado } from '@/rede/conexao'
import { useBloqueioDeCaptura } from '@/seguranca/captura'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Texto } from '@/ui'

type Situacao = 'formulario' | 'trocada' | 'invalido'

// Nenhuma tela do fluxo lê parâmetro de rota: o token vem só do link colado, em memória. Aberta sem ele (por
// exemplo, pelo esquema do app), a tela volta a "Abrir um link" sem nenhum pedido (RNF-17).
export default function NovaSenha() {
  const token = useTokenDo('redefinicao')
  const [semLink] = useState(() => token === null)
  if (semLink) return <Redirect href="/abrir-link" />
  return <Redefinicao />
}

// Nada é pedido à API antes do envio: quem decide se o link vale é a redefinição.
function Redefinicao() {
  useBloqueioDeCaptura('nova-senha')
  const api = useApi()
  const { descartar } = useFluxo()
  const token = useTokenDo('redefinicao')
  const conectado = useConectado()
  const [situacao, definirSituacao] = useState<Situacao>('formulario')
  const [senha, definirSenha] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const [enviando, definirEnviando] = useState(false)

  async function trocar() {
    if (!token) return
    // A senha sai do estado da tela antes de esperar a resposta, com sucesso ou erro (RNF-17). Recusada a
    // senha ou falhada a rede, o token continua para uma nova tentativa.
    const senhaDigitada = senha
    definirSenha('')
    definirErro(null)
    definirEnviando(true)
    try {
      await redefinirSenha(api, token, senhaDigitada)
      descartar()
      definirSituacao('trocada')
    } catch (falha) {
      if (tokenRecusado(falha)) {
        descartar()
        definirSituacao('invalido')
      } else {
        definirErro(falha)
      }
    } finally {
      definirEnviando(false)
    }
  }

  if (situacao === 'trocada') {
    return (
      <TelaDoFluxo titulo={TEXTOS.novaSenhaTitulo}>
        <Texto accessibilityRole="alert">{TEXTOS.senhaTrocada}</Texto>
        <Botao rotulo={TEXTOS.botaoEntrar} aoTocar={levarAEntrada} testID="nova-senha-entrar" />
      </TelaDoFluxo>
    )
  }

  if (situacao === 'invalido') {
    return (
      <TelaDoFluxo titulo={TEXTOS.novaSenhaTitulo}>
        <Texto variante="erro" accessibilityRole="alert">
          {TEXTOS.linkInvalido}
        </Texto>
        <Botao
          rotulo={TEXTOS.esqueciASenha}
          aoTocar={() => router.replace('/recuperar-senha')}
          testID="nova-senha-esqueci"
        />
      </TelaDoFluxo>
    )
  }

  const campos = errosPorCampo(erro)
  return (
    <TelaDoFluxo titulo={TEXTOS.novaSenhaTitulo}>
      <Campo
        rotulo={TEXTOS.campoNovaSenha}
        valor={senha}
        aoMudar={definirSenha}
        segredo
        autoComplete="new-password"
        dica={TEXTOS.dicaDaSenhaNova}
        erros={campos.senha}
        testID="nova-senha-senha"
      />
      {erro !== null && (
        <Texto variante="erro" accessibilityRole="alert" testID="nova-senha-erro">
          {mensagemDoErro(erro)}
        </Texto>
      )}
      <Botao
        rotulo={TEXTOS.trocarASenha}
        aoTocar={() => void trocar()}
        desabilitado={enviando || !conectado}
        testID="nova-senha-trocar"
      />
    </TelaDoFluxo>
  )
}
