import { Redirect, router } from 'expo-router'

import { useFluxo } from '@/acesso/fluxo'
import { levarAEntrada } from '@/acesso/navegacao'
import { Reenvio } from '@/acesso/Reenvio'
import { LinkDoFluxo, TelaDoFluxo } from '@/acesso/TelaDoFluxo'
import { TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

// Depois do cadastro com senha: o cadastro aguarda a verificação do e-mail e não abre sessão.
export default function VerifiqueOEmail() {
  const { emailInformado } = useFluxo()
  if (!emailInformado) return <Redirect href="/abrir-link" />
  return (
    <TelaDoFluxo titulo={TEXTOS.verifiqueTitulo}>
      <Texto variante="suave">{TEXTOS.enviamosUmLink(emailInformado)}</Texto>
      {/* Não fala com a API: fica ativo sem rede. */}
      <Botao
        rotulo={TEXTOS.colarLinkDeVerificacao}
        aoTocar={() => router.push('/abrir-link')}
        testID="verifique-colar-link"
      />
      <Reenvio identificador={emailInformado} rotulo={TEXTOS.reenviarLink} testID="verifique-reenviar" />
      <LinkDoFluxo
        rotulo={TEXTOS.voltarAEntrada}
        aoTocar={levarAEntrada}
        testID="verifique-voltar-a-entrada"
      />
    </TelaDoFluxo>
  )
}
