import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { CampoDeBusca, ItemDeEscolha, PainelDeFiltros, Texto, useBuscaDigitada } from '@/ui'

import { SEM_FILTROS_DO_FEED, TIPOS_DE_COMUNICADO, type FiltrosDoFeed as Filtros } from './consultas'
import { textoDoTipoDeComunicado } from './rotulos'

// A busca fica à vista; o tipo, no painel. Os dois valem também para os fixados.
export function FiltrosDoFeed({
  filtros,
  aoMudar,
}: {
  filtros: Filtros
  aoMudar: (novos: Filtros) => void
}) {
  const [busca, definirBusca] = useBuscaDigitada(filtros.busca, (nova) =>
    aoMudar({ ...filtros, busca: nova }),
  )
  const ativos = [filtros.tipo, filtros.busca].filter(Boolean).length
  return (
    <>
      <CampoDeBusca
        rotulo={TEXTOS.buscarPorTituloOuTexto}
        valor={busca}
        aoMudar={definirBusca}
        testID="feed-busca"
      />
      <PainelDeFiltros
        ativos={ativos}
        aoLimpar={() => {
          definirBusca('')
          aoMudar(SEM_FILTROS_DO_FEED)
        }}
        podeLimpar={ativos > 0 || busca !== ''}
        prefixo="feed"
      >
        <View style={estilos.painel}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.filtroTipo}
          </Texto>
          <ItemDeEscolha
            rotulo={TEXTOS.filtroTodosOsTipos}
            escolhido={filtros.tipo === null}
            aoEscolher={() => aoMudar({ ...filtros, tipo: null })}
            testID="feed-filtro-tipo-todos"
          />
          {TIPOS_DE_COMUNICADO.map((tipo) => (
            <ItemDeEscolha
              key={tipo}
              rotulo={textoDoTipoDeComunicado(tipo)}
              escolhido={filtros.tipo === tipo}
              aoEscolher={() => aoMudar({ ...filtros, tipo })}
              testID={`feed-filtro-tipo-${tipo}`}
            />
          ))}
        </View>
      </PainelDeFiltros>
    </>
  )
}

const estilos = StyleSheet.create({ painel: { gap: 6 } })
