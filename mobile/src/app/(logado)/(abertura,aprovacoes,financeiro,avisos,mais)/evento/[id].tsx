import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useAntesDeFecharAcao } from '@/envio/descarte'
import { acoesDoEvento } from '@/eventos/AcoesDoEvento'
import { CabecalhoDoEvento, DestaqueDoEvento } from '@/eventos/CabecalhoDoEvento'
import { useDetalheDoEvento, useHistoricoDoEvento } from '@/eventos/consultas'
import { FormularioDoOrcamento } from '@/eventos/FormularioDoOrcamento'
import { Presencas } from '@/eventos/Presencas'
import { textoDaAcaoNoEvento } from '@/eventos/rotulos'
import { SaidaDoOrcamento } from '@/eventos/SaidaDoOrcamento'
import { SolicitacaoLigada } from '@/eventos/SolicitacaoLigada'
import { useFotoRecuperada } from '@/financeiro/fotoRecuperada'
import { HistoricoDoDetalhe } from '@/financeiro/ListaDeHistorico'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { DetalheComAcoes, FalhaDaLista, ListaCarregando, Tela, Texto } from '@/ui'

// O detalhe do evento (RF-166): tudo vem da API; as ações, só pelo `acoes` (RNF-16).
export default function DetalheDoEventoTela() {
  const { id, aviso: avisoDaRota } = useLocalSearchParams<{ id: string; aviso?: string }>()
  const detalhe = useDetalheDoEvento(id)
  const historico = useHistoricoDoEvento(id)
  const [aberta, definirAberta] = useState<string | null>(null)
  const [aviso, definirAviso] = useState<string | null>(null)
  const antesDeFechar = useAntesDeFecharAcao()
  const evento = detalhe.data
  // O orçamento é a única ação com arquivo: uma foto que volta depois de o Android fechar o app o abre.
  const podeAbrirOrcamento = Boolean(evento?.acoes.includes('vincular_orcamento'))
  const foto = useFotoRecuperada(podeAbrirOrcamento)

  useEffect(() => {
    if (foto?.comprovante && podeAbrirOrcamento) definirAberta('vincular_orcamento')
  }, [foto, podeAbrirOrcamento])

  // A edição volta ao detalhe com um parâmetro fixo, trocado aqui pelo texto do catálogo.
  useEffect(() => {
    if (avisoDaRota !== 'atualizado') return
    definirAviso(TEXTOS.eventoAtualizado)
    router.setParams({ aviso: undefined })
  }, [avisoDaRota])

  return (
    <Tela>
      <TopoComVoltar testID="evento-voltar" semHistorico="/" />
      {!evento ? (
        <View style={estilos.conteudo}>
          {detalhe.isError ? (
            <FalhaDaLista
              mensagem={mensagemDoErro(detalhe.error)}
              aoTentar={() => void detalhe.refetch()}
            />
          ) : (
            <ListaCarregando />
          )}
        </View>
      ) : (
        <DetalheComAcoes
          testID="detalhe-do-evento"
          testIDDaBarra="evento-acoes"
          atualizando={detalhe.isRefetching}
          aoAtualizar={() => {
            void detalhe.refetch()
            void historico.refetch()
          }}
          destaque={
            <>
              <DestaqueDoEvento evento={evento} />
              {foto?.erro && <Texto variante="erro">{foto.erro}</Texto>}
            </>
          }
          falha={detalhe.isError ? mensagemDoErro(detalhe.error) : null}
          aviso={aviso}
          testIDDoAviso="evento-aviso"
          {...acoesDoEvento({
            evento,
            aberta,
            aoAbrir: (acao) => {
              definirAviso(null)
              definirAberta(acao)
            },
            antesDeFechar,
            aoConcluir: definirAviso,
            formularioExtra: (acao) =>
              acao === 'vincular_orcamento' ? (
                <FormularioDoOrcamento
                  evento={evento}
                  fotoRecuperada={foto?.comprovante ?? null}
                  aoFechar={() => antesDeFechar(() => definirAberta(null))}
                  aoConcluir={(texto) => {
                    definirAberta(null)
                    definirAviso(texto)
                  }}
                />
              ) : null,
          })}
        >
          <CabecalhoDoEvento evento={evento} />
          <SolicitacaoLigada
            titulo={TEXTOS.solicitacaoDoEvento}
            id={evento.solicitacao_do_evento.id}
            situacao={evento.solicitacao_do_evento.situacao}
            testID="evento-solicitacao"
          />
          {evento.orcamento && (
            <>
              <SolicitacaoLigada
                titulo={TEXTOS.orcamentoDoEvento}
                id={evento.orcamento.solicitacao_id}
                situacao={evento.orcamento.situacao}
                testID="evento-orcamento"
              />
              <SaidaDoOrcamento eventoId={evento.id} />
            </>
          )}
          <Presencas evento={evento} />
          <HistoricoDoDetalhe
            consulta={historico}
            textoDaAcao={textoDaAcaoNoEvento}
            testID="evento-historico"
          />
        </DetalheComAcoes>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
