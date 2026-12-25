import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { CampoDeBusca, ItemDeEscolha, PainelDeFiltros, Texto, useBuscaDigitada } from '@/ui'

import {
  SEM_FILTROS_DE_USUARIOS,
  SITUACOES_DO_USUARIO,
  type FiltrosDeUsuarios as Filtros,
} from './usuarios'

// A busca fica à vista; a situação, no painel.
export function FiltrosDeUsuarios({
  filtros,
  aoMudar,
}: {
  filtros: Filtros
  aoMudar: (novos: Filtros) => void
}) {
  const [busca, definirBusca] = useBuscaDigitada(filtros.busca, (nova) =>
    aoMudar({ ...filtros, busca: nova }),
  )
  const ativos = [filtros.situacao, filtros.busca].filter(Boolean).length
  return (
    <>
      <CampoDeBusca
        rotulo={TEXTOS.buscarUsuario}
        valor={busca}
        aoMudar={definirBusca}
        testID="usuarios-busca"
      />
      <PainelDeFiltros
        ativos={ativos}
        aoLimpar={() => {
          definirBusca('')
          aoMudar(SEM_FILTROS_DE_USUARIOS)
        }}
        podeLimpar={ativos > 0 || busca !== ''}
        prefixo="usuarios"
      >
        <View style={estilos.painel}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.filtroSituacao}
          </Texto>
          <ItemDeEscolha
            rotulo={TEXTOS.filtroTodasAsSituacoes}
            escolhido={filtros.situacao === null}
            aoEscolher={() => aoMudar({ ...filtros, situacao: null })}
            testID="usuarios-filtro-situacao-todas"
          />
          {SITUACOES_DO_USUARIO.map((situacao) => (
            <ItemDeEscolha
              key={situacao}
              rotulo={TEXTOS.administracao.situacoesDoUsuario[situacao] ?? situacao}
              escolhido={filtros.situacao === situacao}
              aoEscolher={() => aoMudar({ ...filtros, situacao })}
              testID={`usuarios-filtro-situacao-${situacao}`}
            />
          ))}
        </View>
      </PainelDeFiltros>
    </>
  )
}

const estilos = StyleSheet.create({ painel: { gap: 6 } })
