import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { textoDaSituacaoDoEvento } from '@/eventos/rotulos'
import { dataDoInicio, horaDoInicio } from '@/formatos/data'
import { TEXTOS } from '@/textos'
import { LinhaDeItem, Secao, Texto } from '@/ui'

import { useEventosDoPerfil, type EventoDoPerfil, type PerfilDe } from './consultas'
import { PaginasSeguintes } from './PaginasSeguintes'

function linhaDoEvento({ inicio, local, situacao, papel, resposta }: EventoDoPerfil): string {
  const linha = TEXTOS.perfil.linhaDoEvento(
    `${dataDoInicio(inicio)} ${horaDoInicio(inicio)}`,
    local,
    textoDaSituacaoDoEvento(situacao),
    TEXTOS.perfil.papeis[papel] ?? papel,
  )
  if (!resposta) return linha
  return TEXTOS.perfil.comResposta(linha, TEXTOS.perfil.respostas[resposta] ?? resposta)
}

export function EventosRelacionados({
  de,
  primeira,
}: {
  de: PerfilDe
  primeira: { itens: EventoDoPerfil[]; tem_mais: boolean }
}) {
  const { itens, temMais, erro, carregando, carregarMais } = useEventosDoPerfil(de, primeira)
  return (
    <Secao titulo={TEXTOS.perfil.eventosRelacionados} tipo="linhas" testID="perfil-eventos">
      {itens.length === 0 && <Texto style={estilos.vazio}>{TEXTOS.perfil.nenhumEvento}</Texto>}
      {itens.map((evento) => (
        <LinhaDeItem
          key={evento.id}
          icone="calendar-outline"
          titulo={evento.titulo}
          detalhe={linhaDoEvento(evento)}
          aoTocar={() => router.push({ pathname: '/evento/[id]', params: { id: evento.id } })}
        />
      ))}
      {temMais && (
        <PaginasSeguintes
          rotulo={TEXTOS.perfil.carregarMaisEventos}
          erro={erro}
          carregando={carregando}
          aoCarregar={carregarMais}
        />
      )}
    </Secao>
  )
}

const estilos = StyleSheet.create({ vazio: { paddingVertical: 12 } })
