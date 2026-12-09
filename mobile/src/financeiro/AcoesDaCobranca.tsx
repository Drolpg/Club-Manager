import { View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Secao } from '@/ui'

import type { DetalheDaCobranca } from './consultas'
import { textoDaAcaoDaCobranca } from './rotulos'

const ACOES_CONHECIDAS = new Set(Object.keys(TEXTOS.acoesDaCobranca))

// Os botões seguem exatamente `detalhe.acoes`, na ordem da API (RNF-16); ações desconhecidas são ignoradas.
export function AcoesDaCobranca({
  detalhe,
  aoSelecionar,
}: {
  detalhe: DetalheDaCobranca
  aoSelecionar?: (acao: string) => void
}) {
  const conectado = useConectado()
  const acoes = detalhe.acoes.filter((acao) => ACOES_CONHECIDAS.has(acao))
  if (acoes.length === 0) return null

  return (
    <View testID="acoes-da-cobranca">
      <Secao titulo={TEXTOS.acoesTitulo}>
        {acoes.map((acao) => (
          <Botao
            key={acao}
            rotulo={textoDaAcaoDaCobranca(acao)}
            variante={acao === 'registrar_pagamento' || acao === 'validar_pagamento' ? 'principal' : 'secundario'}
            aoTocar={() => aoSelecionar?.(acao)}
            desabilitado={!conectado}
            testID={`acao-cobranca-${acao}`}
          />
        ))}
      </Secao>
    </View>
  )
}
