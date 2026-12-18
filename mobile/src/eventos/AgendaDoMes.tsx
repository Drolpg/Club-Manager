import { useState } from 'react'
import { RefreshControl, SectionList, StyleSheet, View } from 'react-native'

import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { dataDaApi } from '@/formatos/data'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Selo, Texto } from '@/ui'

import {
  agruparPorDia,
  deslocarMes,
  diaDaSemana,
  diaDeHoje,
  mesDaData,
  mesParaApi,
  nomeDoMes,
} from './agenda'
import { useCalendario } from './consultas'
import { ItemDoEvento } from './ItemDoEvento'
import { hojeDoAparelho } from './relogio'

// O calendário do mês como agenda (RF-088): os publicados e realizados que a API devolve, agrupados por dia.
// Só o mês inicial e o selo "Hoje" usam a data do aparelho; o conteúdo vem da API (RN-021).
export function AgendaDoMes() {
  const conectado = useConectado()
  const [agora] = useState(hojeDoAparelho)
  const [mes, definirMes] = useState(() => mesDaData(agora))
  const calendario = useCalendario(mesParaApi(mes))
  const hoje = diaDeHoje(agora)
  const grupos = agruparPorDia(calendario.data ?? []).map((grupo) => ({ dia: grupo.dia, data: grupo.itens }))

  const cabecalho = (
    <View style={estilos.cabecalho}>
      <View style={estilos.navegacao}>
        <Botao
          rotulo={TEXTOS.mesAnterior}
          variante="secundario"
          aoTocar={() => definirMes(deslocarMes(mes, -1))}
          desabilitado={!conectado}
          testID="agenda-anterior"
        />
        <Botao
          rotulo={TEXTOS.proximoMes}
          variante="secundario"
          aoTocar={() => definirMes(deslocarMes(mes, 1))}
          desabilitado={!conectado}
          testID="agenda-proximo"
        />
      </View>
      <Texto variante="subtitulo" accessibilityRole="header" testID="agenda-mes">
        {nomeDoMes(mes)}
      </Texto>
      {calendario.isError && (
        <FalhaDaArea erro={calendario.error} aoTentar={() => void calendario.refetch()} />
      )}
      {!calendario.data && !calendario.isError && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
    </View>
  )

  return (
    <SectionList
      testID="agenda"
      sections={grupos}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl refreshing={calendario.isRefetching} onRefresh={() => void calendario.refetch()} />
      }
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={calendario.data ? <Texto>{TEXTOS.nenhumEventoNoMes}</Texto> : undefined}
      renderSectionHeader={({ section }) => (
        <View style={estilos.dia} testID={`agenda-dia-${section.dia}`}>
          <Texto variante="forte" accessibilityRole="header">
            {TEXTOS.cabecalhoDoDia(diaDaSemana(section.dia), dataDaApi(section.dia))}
          </Texto>
          {section.dia === hoje && <Selo texto={TEXTOS.hoje} tom="marca" />}
        </View>
      )}
      renderItem={({ item }) => <ItemDoEvento item={item} modo="calendario" />}
      stickySectionHeadersEnabled={false}
    />
  )
}

const estilos = StyleSheet.create({
  lista: { padding: 24, gap: 12 },
  cabecalho: { gap: 12, marginBottom: 4 },
  navegacao: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dia: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 8 },
})
