import { router } from 'expo-router'
import type { ReactNode } from 'react'

import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Cartao, LinhaDeItem, Texto } from '@/ui'

import type { DadosDoPainelBasico } from './consultas'
import { DestaqueDasMinhasCobrancas } from './DestaqueDasMinhasCobrancas'

// Sem número do clube: a API não os manda a este painel, e o app não os pede por outra rota (RF-103).
export function PainelBasico({ painel, atalhos }: { painel: DadosDoPainelBasico; atalhos: ReactNode }) {
  const { em_aberto: emAberto, atrasadas, em_validacao: emValidacao } = painel.minhas_cobrancas
  return (
    <>
      {painel.classificacao_pendente && (
        <Cartao borda="aviso" testID="aviso-de-classificacao">
          <Texto>{TEXTOS.painel.classificacaoPendente}</Texto>
        </Cartao>
      )}
      <DestaqueDasMinhasCobrancas cobrancas={painel.minhas_cobrancas} />
      {atalhos}
      <Cartao tipo="linhas">
        <LinhaDeItem
          icone="wallet-outline"
          titulo={TEXTOS.painel.minhasCobrancas}
          detalhe={TEXTOS.painel.resumoDasCobrancas(
            emAberto.quantidade,
            reais(emAberto.total),
            atrasadas.quantidade,
            reais(atrasadas.total),
            emValidacao.quantidade,
          )}
          aoTocar={() => router.dismissTo({ pathname: '/financeiro', params: { opcao: 'minhas' } })}
          testID="linha-minhas-cobrancas"
        />
        <LinhaDeItem
          icone="notifications-outline"
          titulo={TEXTOS.caixaTitulo}
          detalhe={TEXTOS.painel.naoLidas(painel.notificacoes_nao_lidas)}
          aoTocar={() => router.dismissTo('/notificacoes')}
          testID="linha-notificacoes"
        />
      </Cartao>
    </>
  )
}
