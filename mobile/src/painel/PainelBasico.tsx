import { router } from 'expo-router'

import { TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import type { DadosDoPainelBasico } from './consultas'
import { MinhasCobrancas } from './MinhasCobrancas'

// Sem número do clube: a API não os manda a este painel, e o app não os pede por outra rota (RF-103).
export function PainelBasico({ painel }: { painel: DadosDoPainelBasico }) {
  return (
    <>
      {painel.classificacao_pendente && <Texto>{TEXTOS.painel.classificacaoPendente}</Texto>}
      <MinhasCobrancas cobrancas={painel.minhas_cobrancas} />
      <Texto>{TEXTOS.painel.naoLidas(painel.notificacoes_nao_lidas)}</Texto>
      <Botao
        rotulo={TEXTOS.painel.abrirNotificacoes}
        variante="secundario"
        aoTocar={() => router.push('/notificacoes')}
      />
    </>
  )
}
