import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import {
  ALVOS_DO_ESTORNO,
  useEstornos,
  useTrocarAlvoDosEstornos,
  type AlvoDoEstorno,
} from '@/financeiro/consultasDeSaidas'
import { Grupo } from '@/financeiro/FiltrosDeSaidas'
import { ItemDoEstorno } from '@/financeiro/ItemDoEstorno'
import { textoDoAlvoDoEstorno } from '@/financeiro/rotulos'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { TEXTOS } from '@/textos'
import { Cartao, itensDasPaginas, ListaEmCartao, Tela } from '@/ui'

// Estornos registrados (RF-083, RF-165): de 20 em 20, filtrados pelo alvo, só em memória.
export default function EstornosRegistradosTela() {
  const [alvo, definirAlvo] = useState<AlvoDoEstorno | null>(null)
  const lista = useEstornos(alvo)
  const trocarAlvo = useTrocarAlvoDosEstornos(alvo, definirAlvo)
  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.estornosRegistrados} testID="estornos-voltar" />
      <ListaEmCartao
        consulta={lista}
        itens={itensDasPaginas(lista.data)}
        chave={(item) => item.id}
        desenhar={(item, posicao) => <ItemDoEstorno item={item} {...posicao} />}
        vazio={TEXTOS.nenhumEstorno}
        orientacao={alvo ? TEXTOS.orientacoes.outrosEstornos : TEXTOS.orientacoes.estornos}
        testID="estornos-lista"
        testIDDeMais="estornos-carregar-mais"
      >
        <Cartao>
          <View style={estilos.filtro}>
            <Grupo
              titulo={TEXTOS.alvoDoEstorno}
              todas={TEXTOS.filtroTodos}
              escolhido={alvo}
              opcoes={ALVOS_DO_ESTORNO.map((valor) => ({ valor, rotulo: textoDoAlvoDoEstorno(valor) }))}
              aoEscolher={trocarAlvo}
              prefixo="estornos-alvo"
            />
          </View>
        </Cartao>
      </ListaEmCartao>
    </Tela>
  )
}

const estilos = StyleSheet.create({ filtro: { gap: 6 } })
