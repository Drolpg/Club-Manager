// O histórico da marca, pedido só em "Ver histórico": a ação, a justificativa e quando.
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { dataEHora } from '@/administracao/datas'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

import { useAoRecusarDaMarca } from './acoesGerais'
import { useHistoricoDaMarca } from './gestao'
import { useMarca } from './ProvedorDeMarca'

export function SecaoDeHistorico() {
  const [aberto, definirAberto] = useState(false)
  const conectado = useConectado()
  return (
    <Secao titulo={TEXTOS.marca.historico}>
      {aberto ? (
        <Registros />
      ) : (
        <Botao
          rotulo={TEXTOS.marca.verHistorico}
          variante="secundario"
          aoTocar={() => definirAberto(true)}
          desabilitado={!conectado}
          testID="marca-ver-historico"
        />
      )}
    </Secao>
  )
}

function Registros() {
  const consulta = useHistoricoDaMarca()
  const aoRecusar = useAoRecusarDaMarca()
  useEffect(() => aoRecusar(consulta.error), [aoRecusar, consulta.error])
  const { tema } = useMarca()
  const rotulos = TEXTOS.marca.acoesDoHistorico

  return (
    <View>
      {consulta.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
      {consulta.isError && (
        <FalhaDaArea erro={consulta.error} aoTentar={() => void consulta.refetch()} />
      )}
      {consulta.data?.length === 0 && <Texto>{TEXTOS.marca.semHistorico}</Texto>}
      {consulta.data?.map((registro, indice) => (
        <View
          key={`${registro.acao}-${registro.item_id}-${registro.criado_em}`}
          testID="registro-da-marca"
          style={[
            estilos.registro,
            indice > 0 && [estilos.divisoria, { borderTopColor: tema.cartaoBorda }],
          ]}
        >
          <Texto variante="forte">{rotulos[registro.acao] ?? registro.acao}</Texto>
          {registro.justificativa !== '' && <Texto>{registro.justificativa}</Texto>}
          <Texto variante="suave">{dataEHora(registro.criado_em)}</Texto>
        </View>
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({
  registro: { paddingVertical: 12, gap: 2 },
  divisoria: { borderTopWidth: 1 },
})
