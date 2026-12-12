import { StyleSheet, View } from 'react-native'

import { dataCurta } from '@/notificacoes/caixa'
import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

import type { RegistroDoHistorico } from './consultas'
import { ordenarHistoricoMaisRecente } from './historico'

// Histórico auditado de um item do financeiro, do mais recente para o mais antigo, com "Sistema" quando a
// ação não teve ator. O rótulo de cada código vem do catálogo em src/textos.ts.
export function ListaDeHistorico({
  registros,
  textoDaAcao,
  testID,
}: {
  registros: Pick<RegistroDoHistorico, 'acao' | 'ator' | 'justificativa' | 'criado_em'>[]
  textoDaAcao: (acao: string) => string
  testID: string
}) {
  return (
    <View testID={testID}>
      <Secao titulo={TEXTOS.historicoTitulo}>
        {registros.length === 0 && <Texto variante="suave">{TEXTOS.nenhumRegistro}</Texto>}
        {ordenarHistoricoMaisRecente(registros).map((registro, indice) => {
          const titulo = `${textoDaAcao(registro.acao)} — ${registro.ator?.nome ?? TEXTOS.sistema}`
          return (
            <View key={`${registro.acao}-${registro.criado_em}-${indice}`} style={estilos.bloco}>
              <Texto>{registro.justificativa ? `${titulo}: ${registro.justificativa}` : titulo}</Texto>
              <Texto variante="suave">{dataCurta(registro.criado_em)}</Texto>
            </View>
          )
        })}
      </Secao>
    </View>
  )
}

const estilos = StyleSheet.create({ bloco: { gap: 4 } })
