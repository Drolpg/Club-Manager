import { router } from 'expo-router'

import { useVeEventos } from '@/eventos/acoesGerais'
import { dataDoInicio, horaDoInicio } from '@/formatos/data'
import { TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

import type { DadosDoPainelCompleto } from './consultas'
import { ItemDoPainel } from './ItemDoPainel'

export function ProximosEventos({ eventos }: { eventos: DadosDoPainelCompleto['proximos_eventos'] }) {
  const veEventos = useVeEventos()
  return (
    <Secao titulo={TEXTOS.painel.proximosEventos}>
      {eventos.length === 0 && <Texto>{TEXTOS.painel.nenhumProximoEvento}</Texto>}
      {eventos.map((evento) => (
        <ItemDoPainel
          key={evento.id}
          titulo={evento.titulo}
          detalhe={TEXTOS.painel.eventoEm(
            dataDoInicio(evento.inicio),
            horaDoInicio(evento.inicio),
            evento.categoria_nome,
          )}
          aoTocar={() => router.push({ pathname: '/evento/[id]', params: { id: evento.id } })}
        />
      ))}
      {veEventos && (
        <Botao
          rotulo={TEXTOS.painel.verEventos}
          variante="secundario"
          aoTocar={() => router.push('/eventos')}
        />
      )}
    </Secao>
  )
}
