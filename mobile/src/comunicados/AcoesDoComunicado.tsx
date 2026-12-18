import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao } from '@/ui'

import type { Comunicado } from './consultas'

// As ações de gestão que o app conhece, na ordem em que a API as devolve em `acoes` (RNF-16). `reagir`,
// `retirar_reacao` e `comentar` têm lugar próprio, e um código fora desta lista não ganha botão.
export const ACOES_DO_COMUNICADO = [
  'editar_comunicado',
  'despublicar',
  'republicar',
  'fixar',
  'desafixar',
] as const

const eAcaoDoComunicado = (acao: string): boolean =>
  (ACOES_DO_COMUNICADO as readonly string[]).includes(acao)

export function AcoesDoComunicado({ comunicado }: { comunicado: Comunicado }) {
  const acoes = comunicado.acoes.filter(eAcaoDoComunicado)
  if (acoes.length === 0) return null
  return (
    <View style={estilos.acoes}>
      {acoes.map((acao) => (
        <Botao
          key={acao}
          rotulo={TEXTOS.acoesDoComunicado[acao] ?? acao}
          variante="secundario"
          aoTocar={() => undefined}
          testID={`comunicado-acao-${acao}`}
        />
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({ acoes: { gap: 8 } })
