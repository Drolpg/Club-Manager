import { Redirect } from 'expo-router'
import { useEffect, useRef, useState } from 'react'

import { tokenRecusado, verificar } from '@/acesso/chamadas'
import { useFluxo, useTokenDo } from '@/acesso/fluxo'
import { levarAEntrada } from '@/acesso/navegacao'
import { TelaDoFluxo } from '@/acesso/TelaDoFluxo'
import { useApi } from '@/api/ProvedorDaApi'
import { useConectado } from '@/rede/conexao'
import { useBloqueioDeCaptura } from '@/seguranca/captura'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

type Situacao = 'verificando' | 'verificado' | 'invalido' | 'erro'

// Nenhuma tela do fluxo lê parâmetro de rota: o token vem só do link colado, em memória. Aberta sem ele (por
// exemplo, pelo esquema do app), a tela volta a "Abrir um link" sem nenhum pedido (RNF-17).
export default function Verificacao() {
  const token = useTokenDo('verificacao')
  const [semLink] = useState(() => token === null)
  if (semLink) return <Redirect href="/abrir-link" />
  return <VerificacaoDoEmail />
}

function VerificacaoDoEmail() {
  useBloqueioDeCaptura('verificacao')
  const api = useApi()
  const { descartar } = useFluxo()
  const token = useTokenDo('verificacao')
  const conectado = useConectado()
  const [situacao, definirSituacao] = useState<Situacao>('verificando')
  const [erro, definirErro] = useState<unknown>(null)
  // Um pedido por vez: a montagem dupla do modo estrito não verifica duas vezes.
  const verificando = useRef(false)

  // Sem rede, a verificação espera; quando a rede volta, ela sai (RF-171). Respondida, o link é descartado:
  // a verificação não abre sessão, e quem quiser entra pela entrada.
  useEffect(() => {
    if (situacao !== 'verificando' || !conectado || !token || verificando.current) return
    verificando.current = true
    verificar(api, token)
      .then(() => {
        descartar()
        definirSituacao('verificado')
      })
      .catch((falha: unknown) => {
        if (tokenRecusado(falha)) {
          descartar()
          definirSituacao('invalido')
          return
        }
        definirErro(falha)
        definirSituacao('erro')
      })
      .finally(() => {
        verificando.current = false
      })
  }, [api, conectado, descartar, situacao, token])

  const entrar = (
    <Botao rotulo={TEXTOS.botaoEntrar} aoTocar={levarAEntrada} testID="verificacao-entrar" />
  )

  return (
    <TelaDoFluxo titulo={TEXTOS.verificacaoTitulo}>
      {situacao === 'verificando' && <Texto variante="suave">{TEXTOS.verificando}</Texto>}
      {situacao === 'verificado' && (
        <>
          <Texto accessibilityRole="alert">{TEXTOS.emailVerificado}</Texto>
          {entrar}
        </>
      )}
      {situacao === 'invalido' && (
        <>
          <Texto variante="erro" accessibilityRole="alert">
            {TEXTOS.linkInvalido}
          </Texto>
          <Texto variante="suave">{TEXTOS.tenteEntrar}</Texto>
          {entrar}
        </>
      )}
      {situacao === 'erro' && (
        <>
          <Texto variante="erro" accessibilityRole="alert">
            {mensagemDoErro(erro)}
          </Texto>
          <Botao
            rotulo={TEXTOS.tentarDeNovo}
            aoTocar={() => definirSituacao('verificando')}
            desabilitado={!conectado}
            testID="verificacao-tentar-de-novo"
          />
        </>
      )}
    </TelaDoFluxo>
  )
}
