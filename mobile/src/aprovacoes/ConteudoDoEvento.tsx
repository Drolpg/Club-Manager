import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao, Linha, Texto } from '@/ui'

import type { ConteudoDoEvento as Dados } from './conteudo'

// O conteúdo da solicitação de um evento, legível, com o atalho para o evento: quem decide pelo app chega a
// ele num toque. A data e a hora vêm do texto da API.
export function ConteudoDoEvento({ evento, numero }: { evento: Dados; numero: number }) {
  return (
    <View style={estilos.bloco} testID={`versao-${numero}-evento`}>
      <Texto variante="forte">{TEXTOS.conteudoDoEvento}</Texto>
      <Linha rotulo={TEXTOS.rotuloTitulo} valor={evento.titulo} />
      <Linha rotulo={TEXTOS.rotuloDataEHora} valor={TEXTOS.dataEHora(evento.data, evento.hora)} />
      {evento.local ? <Linha rotulo={TEXTOS.rotuloLocal} valor={evento.local} /> : null}
      {evento.categoria ? <Linha rotulo={TEXTOS.rotuloCategoriaDoEvento} valor={evento.categoria} /> : null}
      <Texto>{evento.envolveCusto ? TEXTOS.envolveCusto : TEXTOS.semCusto}</Texto>
      <Botao
        rotulo={TEXTOS.abrirOEvento}
        variante="secundario"
        aoTocar={() => router.push({ pathname: '/evento/[id]', params: { id: evento.eventoId } })}
        testID={`versao-${numero}-abrir-evento`}
      />
    </View>
  )
}

const estilos = StyleSheet.create({ bloco: { gap: 6 } })
