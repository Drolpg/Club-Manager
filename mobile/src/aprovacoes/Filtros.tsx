import { StyleSheet, View } from 'react-native'

import { EstadoDaLista } from '@/financeiro/EstadoDaLista'
import { TEXTOS } from '@/textos'
import {
  CampoDeBusca,
  Interruptor,
  ItemDeEscolha,
  PainelDeFiltros,
  Texto,
  useBuscaDigitada,
} from '@/ui'

import { SEM_FILTROS, SITUACOES, useTipos, type Filtros as Escolhas } from './consultas'
import { textoDaSituacao } from './rotulos'

function quantosAtivos(filtros: Escolhas): number {
  return [filtros.tipo, filtros.situacao, filtros.minhas].filter(Boolean).length
}

// A busca fica à vista; tipo, situação e "Só as minhas", no painel. Cada mudança troca a
// consulta, que recomeça do começo (RF-122).
export function Filtros({ filtros, aoMudar }: { filtros: Escolhas; aoMudar: (novos: Escolhas) => void }) {
  const tipos = useTipos()
  const [busca, definirBusca] = useBuscaDigitada(filtros.busca, (nova) =>
    aoMudar({ ...filtros, busca: nova }),
  )
  const ativos = quantosAtivos(filtros)
  return (
    <>
      <CampoDeBusca
        rotulo={TEXTOS.buscarPorResumo}
        valor={busca}
        aoMudar={definirBusca}
        testID="aprovacoes-busca"
      />
      <PainelDeFiltros
        ativos={ativos}
        aoLimpar={() => {
          definirBusca('')
          aoMudar(SEM_FILTROS)
        }}
        podeLimpar={ativos > 0 || busca !== ''}
        prefixo="aprovacoes"
      >
        <Texto variante="subtitulo" accessibilityRole="header">
          {TEXTOS.filtroTipo}
        </Texto>
        <ItemDeEscolha
          rotulo={TEXTOS.filtroTodosOsTipos}
          escolhido={filtros.tipo === null}
          aoEscolher={() => aoMudar({ ...filtros, tipo: null })}
        />
        <EstadoDaLista consulta={tipos} />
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
          <Interruptor
            rotulo={TEXTOS.soAsMinhas}
            ligado={filtros.minhas}
            aoMudar={(minhas) => aoMudar({ ...filtros, minhas })}
            testID="aprovacoes-so-as-minhas"
          />
        </View>
      </PainelDeFiltros>
    </>
  )
}

const estilos = StyleSheet.create({
  linha: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
