import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'

import { useFluxo } from '@/acesso/fluxo'
import { reconhecerLink, ROTA_DO_LINK } from '@/acesso/link'
import { voltar } from '@/acesso/navegacao'
import { LinkDoFluxo, TelaDoFluxo } from '@/acesso/TelaDoFluxo'
import { useBloqueioDeCaptura } from '@/seguranca/captura'
import { TEXTOS } from '@/textos'
import { Botao, Campo, Texto } from '@/ui'

// O usuário cola o link do convite ou do e-mail; o app só extrai o token, sem abrir o endereço colado.
// Não fala com a API: funciona sem rede (RF-171).
export default function AbrirLink() {
  useBloqueioDeCaptura('abrir-link')
  const { abrir, descartar } = useFluxo()
  const [texto, definirTexto] = useState('')
  const [naoReconhecido, definirNaoReconhecido] = useState(false)

  // Voltar a esta tela descarta o link anterior; sair dela limpa o campo, para o link colado não ficar
  // visível na pilha (RNF-17).
  useFocusEffect(
    useCallback(() => {
      descartar()
      return () => {
        definirTexto('')
        definirNaoReconhecido(false)
      }
    }, [descartar]),
  )

  function continuar() {
    const link = reconhecerLink(texto)
    if (!link) {
      definirNaoReconhecido(true)
      return
    }
    abrir(link)
    definirTexto('')
    router.push(ROTA_DO_LINK[link.tipo])
  }

  return (
    <TelaDoFluxo titulo={TEXTOS.abrirLinkTitulo}>
      <Texto variante="suave">{TEXTOS.abrirLinkAjuda}</Texto>
      {/* Sem correção, sugestão nem preenchimento automático: o teclado não aprende o token (RNF-17). */}
      <Campo
        rotulo={TEXTOS.campoLink}
        valor={texto}
        aoMudar={(novo) => {
          definirTexto(novo)
          definirNaoReconhecido(false)
        }}
        autoComplete="off"
        importantForAutofill="no"
        keyboardType="visible-password"
        testID="abrir-link-campo"
      />
      {naoReconhecido && (
        <Texto variante="erro" accessibilityRole="alert" testID="abrir-link-erro">
          {TEXTOS.linkNaoReconhecido}
        </Texto>
      )}
      <Botao rotulo={TEXTOS.continuar} aoTocar={continuar} testID="abrir-link-continuar" />
      <LinkDoFluxo rotulo={TEXTOS.voltar} aoTocar={voltar} testID="abrir-link-voltar" />
    </TelaDoFluxo>
  )
}
