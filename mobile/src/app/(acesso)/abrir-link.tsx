import * as Linking from 'expo-linking'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'

import { useFluxo } from '@/acesso/fluxo'
import { enderecoDaTrocaNoSite, reconhecerLink, ROTA_DO_LINK } from '@/acesso/link'
import { voltar } from '@/acesso/navegacao'
import { LinkDoFluxo, TelaDoFluxo } from '@/acesso/TelaDoFluxo'
import { lerAmbiente } from '@/config/ambiente'
import { useBloqueioDeCaptura } from '@/seguranca/captura'
import { TEXTOS } from '@/textos'
import { Botao, Campo, Texto } from '@/ui'

// O usuário cola o link do convite ou do e-mail; o app só extrai o token, sem abrir o endereço colado.
// A troca de e-mail se confirma no site: o app abre o navegador no endereço do build.
// Não fala com a API: funciona sem rede (RF-171).
export default function AbrirLink() {
  useBloqueioDeCaptura('abrir-link')
  const { abrir, descartar } = useFluxo()
  const [texto, definirTexto] = useState('')
  const [erro, definirErro] = useState<string | null>(null)

  // Voltar a esta tela descarta o link anterior; sair dela limpa o campo, para o link colado não ficar
  // visível na pilha (RNF-17).
  useFocusEffect(
    useCallback(() => {
      descartar()
      return () => {
        definirTexto('')
        definirErro(null)
      }
    }, [descartar]),
  )

  async function abrirNoSite(endereco: string) {
    try {
      await Linking.openURL(endereco)
      definirTexto('')
    } catch {
      definirErro(TEXTOS.navegadorNaoAbriu)
    }
  }

  function continuar() {
    const noSite = enderecoDaTrocaNoSite(texto, lerAmbiente().endereco)
    if (noSite) {
      void abrirNoSite(noSite)
      return
    }
    const link = reconhecerLink(texto)
    if (!link) {
      definirErro(TEXTOS.linkNaoReconhecido)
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
          definirErro(null)
        }}
        autoComplete="off"
        importantForAutofill="no"
        keyboardType="visible-password"
        testID="abrir-link-campo"
      />
      {erro && (
        <Texto variante="erro" accessibilityRole="alert" testID="abrir-link-erro">
          {erro}
        </Texto>
      )}
      <Botao rotulo={TEXTOS.continuar} aoTocar={continuar} testID="abrir-link-continuar" />
      <LinkDoFluxo rotulo={TEXTOS.voltar} aoTocar={voltar} testID="abrir-link-voltar" />
    </TelaDoFluxo>
  )
}
