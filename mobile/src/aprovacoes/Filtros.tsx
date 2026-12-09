import { useState } from 'react'
import { StyleSheet, Switch, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao, ItemDeEscolha, Texto } from '@/ui'

import { SEM_FILTROS, SITUACOES, useTipos, type Filtros as Escolhas } from './consultas'
import { textoDaSituacao } from './rotulos'

function quantosAtivos(filtros: Escolhas): number {
  return (filtros.tipo ? 1 : 0) + (filtros.situacao ? 1 : 0) + (filtros.minhas ? 1 : 0)
}

// Tipo, situação e "Só as minhas"; cada mudança troca a consulta, que recomeça do começo (RF-122).
export function Filtros({ filtros, aoMudar }: { filtros: Escolhas; aoMudar: (novos: Escolhas) => void }) {
  const [aberto, definirAberto] = useState(false)
  const tipos = useTipos()
  const ativos = quantosAtivos(filtros)
  return (
    <View style={estilos.filtros}>
      <Botao
        rotulo={ativos > 0 ? TEXTOS.filtrosAtivos(ativos) : TEXTOS.filtros}
        variante="secundario"
        aoTocar={() => definirAberto((atual) => !atual)}
        testID="aprovacoes-filtros"
      />
      {aberto && (
        <View style={estilos.painel}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.filtroTipo}
          </Texto>
          <ItemDeEscolha
            rotulo={TEXTOS.filtroTodosOsTipos}
            escolhido={filtros.tipo === null}
            aoEscolher={() => aoMudar({ ...filtros, tipo: null })}
          />
          {(tipos.data ?? []).map((tipo) => (
            <ItemDeEscolha
              key={tipo.codigo}
              rotulo={tipo.nome}
              escolhido={filtros.tipo === tipo.codigo}
              aoEscolher={() => aoMudar({ ...filtros, tipo: tipo.codigo })}
            />
          ))}
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.filtroSituacao}
          </Texto>
          <ItemDeEscolha
            rotulo={TEXTOS.filtroTodasAsSituacoes}
            escolhido={filtros.situacao === null}
            aoEscolher={() => aoMudar({ ...filtros, situacao: null })}
          />
          {SITUACOES.map((situacao) => (
            <ItemDeEscolha
              key={situacao}
              rotulo={textoDaSituacao(situacao)}
              escolhido={filtros.situacao === situacao}
              aoEscolher={() => aoMudar({ ...filtros, situacao })}
            />
          ))}
          <View style={estilos.linha}>
            <Texto>{TEXTOS.soAsMinhas}</Texto>
            <Switch
              accessibilityLabel={TEXTOS.soAsMinhas}
              value={filtros.minhas}
              onValueChange={(minhas) => aoMudar({ ...filtros, minhas })}
              testID="aprovacoes-so-as-minhas"
            />
          </View>
          <Botao
            rotulo={TEXTOS.limparFiltros}
            variante="secundario"
            aoTocar={() => aoMudar(SEM_FILTROS)}
            desabilitado={ativos === 0}
            testID="aprovacoes-limpar-filtros"
          />
        </View>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  filtros: { gap: 8 },
  painel: { gap: 4 },
  linha: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
