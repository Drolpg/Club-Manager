import { router } from 'expo-router'

import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

import type { CobrancasDoPainel } from './consultas'
import { ItemDoPainel } from './ItemDoPainel'

export function MinhasCobrancas({ cobrancas }: { cobrancas: CobrancasDoPainel }) {
  const { em_aberto: emAberto, atrasadas, em_validacao: emValidacao, proxima } = cobrancas
  return (
    <Secao titulo={TEXTOS.painel.minhasCobrancas}>
      <Texto>
        {TEXTOS.painel.resumoDasCobrancas(
          emAberto.quantidade,
          reais(emAberto.total),
          atrasadas.quantidade,
          reais(atrasadas.total),
          emValidacao.quantidade,
        )}
      </Texto>
      {proxima && (
        <ItemDoPainel
          titulo={TEXTOS.painel.proximaCobranca(
            proxima.descricao,
            reais(proxima.valor),
            dataDaApi(proxima.vencimento),
          )}
          aoTocar={() => router.push({ pathname: '/cobranca/[id]', params: { id: proxima.id } })}
        />
      )}
      <Botao
        rotulo={TEXTOS.painel.verMinhasCobrancas}
        variante="secundario"
        aoTocar={() => router.push({ pathname: '/financeiro', params: { opcao: 'minhas' } })}
      />
    </Secao>
  )
}
