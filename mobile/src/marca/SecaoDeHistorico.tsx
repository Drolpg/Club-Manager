// O histórico da marca, pedido só em "Ver histórico": a ação, a justificativa, quem fez (ou "Sistema") e
// quando. Num estilo do clube, também o nome dele e o que mudou (RF-193).
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { dataEHora } from '@/administracao/datas'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { PaginasSeguintes } from '@/perfil/PaginasSeguintes'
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

const CAMPOS_DO_ESTILO = ['nome', 'base', 'cor'] as const
const textoDe = (valor: unknown) => (typeof valor === 'string' ? valor : '')

// A API manda o valor de antes de cada campo, mude ele ou não: só o que mudou aparece.
function detalhesDoEstilo(acao: string, dados: Record<string, unknown>): string[] {
  if (!acao.startsWith('ESTILO_')) return []
  const mudancas = CAMPOS_DO_ESTILO.flatMap((campo) => {
    const [antes, depois] = [textoDe(dados[`${campo}_anterior`]), textoDe(dados[campo])]
    return antes === '' || antes === depois ? [] : [TEXTOS.estilos.mudanca(campo, antes, depois)]
  })
  return [textoDe(dados.nome), ...mudancas].filter((texto) => texto !== '')
}

function Registros() {
  const consulta = useHistoricoDaMarca()
  const aoRecusar = useAoRecusarDaMarca()
  useEffect(() => aoRecusar(consulta.error), [aoRecusar, consulta.error])
  const { tema } = useMarca()
  const rotulos = TEXTOS.marca.acoesDoHistorico
  const registros = consulta.data?.pages.flatMap((pagina) => pagina.itens)

  return (
    <View>
      {consulta.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
      {consulta.isError && !consulta.isFetchNextPageError && (
        <FalhaDaArea erro={consulta.error} aoTentar={() => void consulta.refetch()} />
      )}
      {registros?.length === 0 && <Texto>{TEXTOS.marca.semHistorico}</Texto>}
      {registros?.map((registro, indice) => (
        <View
          key={registro.id ?? `${registro.acao}-${registro.item_id}-${registro.criado_em}`}
          testID="registro-da-marca"
          style={[
            estilos.registro,
            indice > 0 && [estilos.divisoria, { borderTopColor: tema.cartaoBorda }],
          ]}
        >
          <Texto variante="forte">{rotulos[registro.acao] ?? registro.acao}</Texto>
          {detalhesDoEstilo(registro.acao, registro.dados).map((texto) => (
            <Texto key={texto}>{texto}</Texto>
          ))}
          {registro.justificativa !== '' && <Texto>{registro.justificativa}</Texto>}
          <Texto variante="suave">{registro.ator?.nome ?? TEXTOS.sistema}</Texto>
          <Texto variante="suave">{dataEHora(registro.criado_em)}</Texto>
        </View>
      ))}
      {consulta.hasNextPage && (
        <PaginasSeguintes
          rotulo={TEXTOS.carregarMais}
          erro={consulta.isFetchNextPageError ? consulta.error : null}
          // Também na releitura depois de salvar: pedir a página ali a interromperia.
          carregando={consulta.isFetching}
          aoCarregar={() => void consulta.fetchNextPage()}
        />
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  registro: { paddingVertical: 12, gap: 2 },
  divisoria: { borderTopWidth: 1 },
})
