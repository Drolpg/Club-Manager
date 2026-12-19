// O histórico de um item do acesso, pedido só em "Ver histórico": a ação, quem fez (ou "Sistema") e quando.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { components } from '@/api/esquema'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { useAoRecusar } from './acoesGerais'
import { dataEHora } from './datas'

export type RegistroDoAcesso = components['schemas']['AcessoHistorico']

export const chaveDoHistorico = (id: string) => ['acesso', 'historico', id] as const

interface Props {
  id: string
  consultar: () => Promise<RegistroDoAcesso[]>
  testID: string
}

export function Historico(props: Props) {
  const [aberto, definirAberto] = useState(false)
  const conectado = useConectado()
  if (aberto) return <Registros {...props} />
  return (
    <Botao
      rotulo={TEXTOS.administracao.verHistorico}
      variante="secundario"
      aoTocar={() => definirAberto(true)}
      desabilitado={!conectado}
      testID={props.testID}
    />
  )
}

function Registros({ id, consultar }: Props) {
  const chave = chaveDoHistorico(id)
  const consulta = useQuery({ queryKey: chave, queryFn: consultar, retry: false, staleTime: 0 })
  const aoRecusar = useAoRecusar()
  useEffect(() => aoRecusar(consulta.error), [aoRecusar, consulta.error])
  const rotulos = TEXTOS.administracao.acoesDoHistorico

  return (
    <View style={estilos.lista}>
      <Texto variante="forte" accessibilityRole="header">
        {TEXTOS.historicoTitulo}
      </Texto>
      {consulta.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
      {consulta.isError && <FalhaDaArea erro={consulta.error} aoTentar={() => void consulta.refetch()} />}
      {consulta.data?.map((registro) => {
        const quem = `${rotulos[registro.acao] ?? registro.acao} — ${registro.ator?.nome ?? TEXTOS.sistema}`
        return (
          <View key={`${registro.acao}-${registro.criado_em}`} style={estilos.registro}>
            <Texto>{registro.justificativa ? `${quem}: ${registro.justificativa}` : quem}</Texto>
            <Texto variante="suave">{dataEHora(registro.criado_em)}</Texto>
          </View>
        )
      })}
    </View>
  )
}

const estilos = StyleSheet.create({ lista: { gap: 8 }, registro: { gap: 2 } })
