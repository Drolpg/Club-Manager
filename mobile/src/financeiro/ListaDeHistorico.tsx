import type { UseQueryResult } from '@tanstack/react-query'
import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { dataCurta, semAno } from '@/notificacoes/caixa'
import { TEXTOS } from '@/textos'
import { Cartao, Texto } from '@/ui'

import type { RegistroDoHistorico } from './consultas'
import { FalhaDaArea } from './FalhaDaArea'
import { ordenarHistoricoMaisRecente } from './historico'

type Registro = Pick<RegistroDoHistorico, 'acao' | 'ator' | 'justificativa' | 'criado_em'>

// Uma linha por registro: a ação, quem e quando, e a justificativa quando há. "Sistema" quando a ação não
// teve ator. A leitura traz a data com o ano.
export function LinhasDoHistorico({
  registros,
  textoDaAcao,
}: {
  registros: readonly Registro[]
  textoDaAcao: (acao: string) => string
}) {
  const { tema } = useMarca()
  return (
    <View>
      {registros.map((registro, indice) => {
        const acao = textoDaAcao(registro.acao)
        const quem = registro.ator?.nome ?? TEXTOS.sistema
        const quando = dataCurta(registro.criado_em)
        return (
          <View
            key={`${registro.acao}-${registro.criado_em}-${indice}`}
            testID="registro-do-historico"
            accessible
            accessibilityLabel={[acao, quem, quando, registro.justificativa].filter(Boolean).join(', ')}
            style={[
              estilos.registro,
              indice === 0
                ? estilos.primeiro
                : [estilos.divisoria, { borderTopColor: tema.cartaoBorda }],
            ]}
          >
            <Texto>{acao}</Texto>
            <Texto variante="suave">{TEXTOS.quemEQuando(quem, semAno(quando))}</Texto>
            {registro.justificativa ? <Texto variante="suave">{registro.justificativa}</Texto> : null}
          </View>
        )
      })}
    </View>
  )
}

// Histórico auditado de um item, do mais recente para o mais antigo. O rótulo de cada código vem do catálogo
// em src/textos.ts.
export function ListaDeHistorico({
  registros,
  textoDaAcao,
  testID,
}: {
  registros: Registro[]
  textoDaAcao: (acao: string) => string
  testID: string
}) {
  return (
    <Cartao testID={testID}>
      <Texto variante="subtitulo" accessibilityRole="header">
        {TEXTOS.historicoTitulo}
      </Texto>
      {registros.length === 0 ? (
        <Texto variante="suave">{TEXTOS.nenhumRegistro}</Texto>
      ) : (
        <LinhasDoHistorico registros={ordenarHistoricoMaisRecente(registros)} textoDaAcao={textoDaAcao} />
      )}
    </Cartao>
  )
}

/** O histórico num detalhe. Uma falha só dele não esconde o item, mas não fica calada. */
export function HistoricoDoDetalhe({
  consulta,
  textoDaAcao,
  testID,
}: {
  consulta: Pick<UseQueryResult<Registro[]>, 'data' | 'isError' | 'error' | 'refetch'>
  textoDaAcao: (acao: string) => string
  testID: string
}) {
  if (consulta.data) {
    return <ListaDeHistorico registros={consulta.data} textoDaAcao={textoDaAcao} testID={testID} />
  }
  if (!consulta.isError) return null
  return (
    <Cartao testID={testID}>
      <Texto variante="subtitulo" accessibilityRole="header">
        {TEXTOS.historicoTitulo}
      </Texto>
      <FalhaDaArea erro={consulta.error} aoTentar={() => void consulta.refetch()} />
    </Cartao>
  )
}

const estilos = StyleSheet.create({
  registro: { paddingVertical: 12, gap: 2 },
  // O cartão já separa o título do que vem depois.
  primeiro: { paddingTop: 0 },
  divisoria: { borderTopWidth: 1 },
})
