import { StyleSheet, View } from 'react-native'

import { dataDaApi, dataDoInicio, horaDoInicio } from '@/formatos/data'
import { TEXTOS } from '@/textos'
import { Selo, Texto } from '@/ui'

import type { DetalheDoEvento } from './consultas'
import { textoDaSituacaoDoEvento, tomDaSituacaoDoEvento } from './rotulos'

// Os dados do evento como a API devolve (o título fica no topo da tela): a data e a hora recortadas do
// texto, sem conta no app.
export function CabecalhoDoEvento({ evento }: { evento: DetalheDoEvento }) {
  const linha = TEXTOS.linhaDoEvento(
    dataDoInicio(evento.inicio),
    horaDoInicio(evento.inicio),
    evento.local,
    evento.categoria_nome,
  )
  const realizacao = evento.realizacao
  const cancelamento = evento.cancelamento
  return (
    <View style={estilos.cabecalho} testID="evento-cabecalho">
      <Selo texto={textoDaSituacaoDoEvento(evento.situacao)} tom={tomDaSituacaoDoEvento(evento.situacao)} />
      <Texto>{evento.envolve_custo ? `${linha}${TEXTOS.envolveCustoSufixo}` : linha}</Texto>
      {evento.descricao ? <Texto>{evento.descricao}</Texto> : null}
      <Texto variante="suave">{TEXTOS.propostoPor(evento.proponente.nome)}</Texto>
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
    </View>
  )
}

const estilos = StyleSheet.create({ cabecalho: { gap: 8 }, bloco: { gap: 4 } })
