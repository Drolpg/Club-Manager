import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao } from '@/ui'

import type { DetalheDoDocumento } from './consultas'

// As ações sobre o documento que o app conhece, na ordem em que a API as devolve em `acoes` (RNF-16).
export const ACOES_DO_DOCUMENTO = ['nova_versao', 'arquivar', 'desarquivar'] as const

export type AcaoDoDocumento = (typeof ACOES_DO_DOCUMENTO)[number]

const eAcaoDoDocumento = (acao: string): acao is AcaoDoDocumento =>
  (ACOES_DO_DOCUMENTO as readonly string[]).includes(acao)

export function AcoesDoDocumento({
  documento,
  aoAcionar,
}: {
  documento: DetalheDoDocumento
  aoAcionar: (acao: AcaoDoDocumento) => void
}) {
  return (
    <View style={estilos.acoes}>
      {documento.acoes.filter(eAcaoDoDocumento).map((acao) => (
        <Botao
          key={acao}
          rotulo={TEXTOS.acoesDoDocumento[acao] ?? acao}
          variante="secundario"
          aoTocar={() => aoAcionar(acao)}
          testID={`documento-acao-${acao}`}
        />
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({ acoes: { gap: 8 } })
