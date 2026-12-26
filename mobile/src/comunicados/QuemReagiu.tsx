import { View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Secao } from '@/ui'

import type { Comunicado } from './consultas'
import { REACOES, textoDaReacao } from './rotulos'
import { TextoLivre } from './TextoLivre'

// Quem reagiu, por tipo, com os nomes como a API devolve; a API só manda `quem` a quem lê a gestão (RNF-12).
export function QuemReagiu({ reacoes }: { reacoes: Comunicado['reacoes'] }) {
  const linhas = REACOES.flatMap((tipo) => {
    const pessoas = reacoes.quem?.[tipo] ?? []
    return pessoas.length > 0
      ? [{ tipo, texto: TEXTOS.reacaoComNomes(textoDaReacao(tipo), pessoas.map((p) => p.nome).join(', ')) }]
      : []
  })
  if (linhas.length === 0) return null
  return (
    <Secao titulo={TEXTOS.quemReagiu}>
      <View testID="comunicado-quem-reagiu">
        {linhas.map((linha) => (
          <TextoLivre key={linha.tipo}>{linha.texto}</TextoLivre>
        ))}
      </View>
    </Secao>
  )
}
