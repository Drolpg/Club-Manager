import { useState, type ReactNode } from 'react'
import { RefreshControl, SectionList, StyleSheet, View } from 'react-native'

import { dataDaApi } from '@/formatos/data'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, FalhaDaLista, GrupoDeBotoes, ListaCarregando, ListaVazia, Selo, Texto } from '@/ui'

import {
  agruparPorDia,
  deslocarMes,
  diaDaSemana,
  diaDeHoje,
  mesDaData,
  mesParaApi,
  tituloDoMes,
} from './agenda'
import { useCalendario } from './consultas'
import { ItemDoEvento } from './ItemDoEvento'
import { hojeDoAparelho } from './relogio'

// O calendário do mês como agenda (RF-088): os publicados e realizados que a API devolve, agrupados por dia.
// Só o mês inicial e o selo "Hoje" usam a data do aparelho; o conteúdo vem da API (RN-021).
export function AgendaDoMes({ children }: { children?: ReactNode }) {
  const conectado = useConectado()
  const [agora] = useState(hojeDoAparelho)
  const [mes, definirMes] = useState(() => mesDaData(agora))
  const calendario = useCalendario(mesParaApi(mes))
  const hoje = diaDeHoje(agora)
  const grupos = agruparPorDia(calendario.data ?? []).map((grupo) => ({ dia: grupo.dia, data: grupo.itens }))

  const cabecalho = (
    <View style={estilos.cabecalho}>
      {children}
      <GrupoDeBotoes>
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
      </GrupoDeBotoes>
      <Texto variante="subtitulo" accessibilityRole="header" testID="agenda-mes">
        {tituloDoMes(mes)}
      </Texto>
      {calendario.isError && (
        <FalhaDaLista
          mensagem={mensagemDoErro(calendario.error)}
          aoTentar={() => void calendario.refetch()}
        />
      )}
      {!calendario.data && !calendario.isError && <ListaCarregando />}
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
      ListEmptyComponent={
        calendario.data ? (
          <ListaVazia texto={TEXTOS.nenhumEventoNoMes} orientacao={TEXTOS.orientacoes.outroMes} />
        ) : undefined
      }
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
  lista: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, gap: 14 },
  cabecalho: { gap: 14 },
  dia: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
})
