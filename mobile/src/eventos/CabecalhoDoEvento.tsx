import { StyleSheet, View } from 'react-native'

import { dataDaApi, dataDoInicio, horaDoInicio } from '@/formatos/data'
import { TEXTOS } from '@/textos'
import { Cartao, DestaqueDoDetalhe, Texto } from '@/ui'

import type { DetalheDoEvento } from './consultas'
import { textoDaSituacaoDoEvento, tomDaSituacaoDoEvento } from './rotulos'

// O alto do detalhe: a situação, o título, quando e onde. A data e a hora são recortadas do texto da API, sem
// conta no app.
export function DestaqueDoEvento({ evento }: { evento: DetalheDoEvento }) {
  const linha = TEXTOS.linhaDoEvento(
    dataDoInicio(evento.inicio),
    horaDoInicio(evento.inicio),
    evento.local,
    evento.categoria_nome,
  )
  return (
    <DestaqueDoDetalhe
      testID="destaque-do-evento"
      selos={[
        { texto: textoDaSituacaoDoEvento(evento.situacao), tom: tomDaSituacaoDoEvento(evento.situacao) },
      ]}
      titulo={evento.titulo}
      detalhes={[
        evento.envolve_custo ? `${linha}${TEXTOS.envolveCustoSufixo}` : linha,
        TEXTOS.propostoPor(evento.proponente.nome),
      ]}
    />
  )
}

// A descrição e o fim que o evento teve; sem nada disso, o cartão não existe.
export function CabecalhoDoEvento({ evento }: { evento: DetalheDoEvento }) {
  const { descricao, realizacao, cancelamento } = evento
  if (!descricao && !realizacao && !cancelamento) return null
  return (
    <Cartao testID="evento-cabecalho">
      {descricao ? <Texto>{descricao}</Texto> : null}
      {realizacao && (
        <View style={estilos.bloco}>
          <Texto>
            {TEXTOS.realizadoEmPor(dataDaApi(realizacao.data), realizacao.por?.nome ?? TEXTOS.sistema)}
          </Texto>
          {realizacao.motivo ? <Texto>{TEXTOS.motivoDoEvento(realizacao.motivo)}</Texto> : null}
        </View>
      )}
      {cancelamento && (
        <Texto>
          {cancelamento.pelo_sistema
            ? TEXTOS.canceladoPeloSistema(cancelamento.motivo)
            : TEXTOS.canceladoPor(cancelamento.por?.nome ?? TEXTOS.sistema, cancelamento.motivo)}
        </Texto>
      )}
    </Cartao>
  )
}

const estilos = StyleSheet.create({ bloco: { gap: 4 } })
