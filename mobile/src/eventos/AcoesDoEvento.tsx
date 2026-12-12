import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao } from '@/ui'

import type { DetalheDoEvento } from './consultas'

// As ações sobre o evento que o app conhece. A presença tem a seção dela.
export const ACOES_DO_EVENTO = [
  'editar',
  'reabrir',
  'vincular_orcamento',
  'confirmar_realizacao',
  'cancelar',
] as const

type AcaoDoEvento = (typeof ACOES_DO_EVENTO)[number]

const eAcaoDoEvento = (acao: string): acao is AcaoDoEvento =>
  (ACOES_DO_EVENTO as readonly string[]).includes(acao)

// Os botões são exatamente os do campo `acoes` da API, na ordem dela (RNF-16); código desconhecido não ganha
// botão. Editar abre a tela própria; as outras ações abrem dentro do detalhe.
export function AcoesDoEvento({
  evento,
  aberta,
  aoAbrir,
}: {
  evento: DetalheDoEvento
  aberta: string | null
  aoAbrir: (acao: string) => void
}) {
  const acoes = evento.acoes.filter(eAcaoDoEvento)
  if (acoes.length === 0) return null
  return (
    <View style={estilos.acoes} testID="evento-acoes">
      {acoes.map((acao) => (
        <Botao
          key={acao}
          rotulo={TEXTOS.acoesDoEvento[acao] ?? acao}
          variante={aberta === acao ? 'principal' : 'secundario'}
          aoTocar={() =>
            acao === 'editar'
              ? router.push({ pathname: '/evento/[id]/editar', params: { id: evento.id } })
              : aoAbrir(acao)
          }
          testID={`evento-acao-${acao}`}
        />
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({ acoes: { gap: 8 } })
