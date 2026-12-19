import { router } from 'expo-router'

import { textoDaSituacaoDoEvento } from '@/eventos/rotulos'
import { dataDoInicio, horaDoInicio } from '@/formatos/data'
import { ItemDoPainel } from '@/painel/ItemDoPainel'
import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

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
    <Secao titulo={TEXTOS.perfil.eventosRelacionados}>
      {itens.length === 0 && <Texto>{TEXTOS.perfil.nenhumEvento}</Texto>}
      {itens.map((evento) => (
        <ItemDoPainel
          key={evento.id}
          titulo={evento.titulo}
          detalhe={linhaDoEvento(evento)}
          aoTocar={() => router.push({ pathname: '/evento/[id]', params: { id: evento.id } })}
        />
      ))}
      <PaginasSeguintes
        rotulo={TEXTOS.perfil.carregarMaisEventos}
        temMais={temMais}
        erro={erro}
        carregando={carregando}
        aoCarregar={carregarMais}
      />
    </Secao>
  )
}
