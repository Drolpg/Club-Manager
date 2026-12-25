// O histórico de um item do acesso, pedido só em "Ver histórico": a ação, quem fez (ou "Sistema") e quando.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { components } from '@/api/esquema'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Cartao, Texto } from '@/ui'

import { useAoRecusar } from './acoesGerais'
import { dataEHora } from './datas'

export type RegistroDoAcesso = components['schemas']['AcessoHistorico']

export const chaveDoHistorico = (id: string) => ['acesso', 'historico', id] as const

interface Props {
  id: string
  consultar: () => Promise<RegistroDoAcesso[]>
  testID: string
  /** De qual item é, quando a tela tem vários. */
  doItem?: string
  /** Já está dentro de um cartão: não abre outro. */
  emCartao?: boolean
  /** Numa lista que desmonta o que sai da tela, quem guarda se está aberto é a tela. */
  guardado?: { aberto: boolean; aoAbrir: () => void }
}

export function Historico({ guardado, ...props }: Props) {
  const [abertoAqui, definirAbertoAqui] = useState(false)
  const aberto = guardado?.aberto ?? abertoAqui
  const conectado = useConectado()
  if (aberto) return <Registros {...props} />
  return (
    <Botao
      rotulo={TEXTOS.administracao.verHistorico}
      doItem={props.doItem}
      variante={props.emCartao ? 'link' : 'secundario'}
      aoTocar={guardado?.aoAbrir ?? (() => definirAbertoAqui(true))}
      desabilitado={!conectado}
      testID={props.testID}
    />
  )
}

function Registros({ id, consultar, testID, emCartao = false }: Omit<Props, 'guardado' | 'doItem'>) {
  const chave = chaveDoHistorico(id)
  const consulta = useQuery({ queryKey: chave, queryFn: consultar, retry: false, staleTime: 0 })
  const aoRecusar = useAoRecusar()
  const { tema } = useMarca()
  useEffect(() => aoRecusar(consulta.error), [aoRecusar, consulta.error])
  const rotulos = TEXTOS.administracao.acoesDoHistorico

  const conteudo = (
    <>
      <Texto variante="subtitulo" accessibilityRole="header">
        {TEXTOS.historicoTitulo}
      </Texto>
      {consulta.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
      {consulta.isError && <FalhaDaArea erro={consulta.error} aoTentar={() => void consulta.refetch()} />}
      {consulta.data && (
        <View>
          {consulta.data.map((registro, indice) => {
            const acao = rotulos[registro.acao] ?? registro.acao
            const quem = registro.ator?.nome ?? TEXTOS.sistema
            const quando = dataEHora(registro.criado_em)
            return (
              <View
                key={`${registro.acao}-${registro.criado_em}`}
                testID="registro-do-historico"
                accessible
                accessibilityLabel={[acao, quem, quando, registro.justificativa].filter(Boolean).join(', ')}
                style={[
                  estilos.registro,
                  indice > 0 && [estilos.divisoria, { borderTopColor: tema.cartaoBorda }],
                ]}
              >
                <Texto>{acao}</Texto>
                <Texto variante="suave">{quem}</Texto>
                <Texto variante="suave">{quando}</Texto>
                {registro.justificativa ? <Texto variante="suave">{registro.justificativa}</Texto> : null}
              </View>
            )
          })}
        </View>
      )}
    </>
  )
  if (!emCartao) return <Cartao testID={testID}>{conteudo}</Cartao>
  return (
    <View testID={testID} style={estilos.dentro}>
      {conteudo}
    </View>
  )
}

const estilos = StyleSheet.create({
  dentro: { gap: 12 },
  registro: { paddingVertical: 12, gap: 2 },
  divisoria: { borderTopWidth: 1 },
})
