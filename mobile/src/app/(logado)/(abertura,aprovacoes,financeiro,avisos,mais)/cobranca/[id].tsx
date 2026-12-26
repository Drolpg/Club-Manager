import { useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { apagarArquivo, recuperarFotoPendente } from '@/arquivos/comprovantes'
import { useAbrirArquivo } from '@/arquivos/useAbrirArquivo'
import { useQuemPedeAFoto } from '@/arquivos/useQuemPedeAFoto'
import { useAcoesDaCobranca, type FotoPendenteInicial } from '@/financeiro/AcoesDaCobranca'
import { CartaoPix } from '@/financeiro/CartaoPix'
import {
  baixarRecibo,
  useDetalheDaCobranca,
  useHistoricoDaCobranca,
  type DetalheDaCobranca,
} from '@/financeiro/consultas'
import { mensagemDoErroDaCobranca } from '@/financeiro/erros'
import { textoDaSituacaoDaCobranca, tomDaSituacaoDaCobranca } from '@/financeiro/rotulos'
import { SecoesDaCobranca } from '@/financeiro/SecoesDaCobranca'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import {
  Botao,
  Cartao,
  DestaqueDoDetalhe,
  DetalheComAcoes,
  FalhaDaLista,
  Linha,
  ListaCarregando,
  Tela,
  Texto,
} from '@/ui'

export default function DetalheDaCobrancaTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const detalhe = useDetalheDaCobranca(id)
  const historico = useHistoricoDaCobranca(id)
  const dados = detalhe.data
  const [fotoPendente, definirFotoPendente] = useState<FotoPendenteInicial | null>(null)
  const conferiuPendente = useRef(false)
  const quemPede = useQuemPedeAFoto()
  const podeRegistrarPagamento = Boolean(dados?.acoes.includes('registrar_pagamento'))

  useEffect(() => {
    if (!podeRegistrarPagamento || conferiuPendente.current) return
    conferiuPendente.current = true
    let ativo = true
    void recuperarFotoPendente(quemPede).then((resultado) => {
      if (!ativo) {
        // A tela já saiu: a cópia recuperada não tem mais quem a apague (RNF-17).
        if (resultado.tipo === 'ok') apagarArquivo(resultado.comprovante.uri)
        return
      }
      if (resultado.tipo === 'nenhum') return
      if (resultado.tipo === 'ok') {
        definirFotoPendente({ comprovante: resultado.comprovante, erro: null })
      } else if (resultado.tipo === 'erro_sistema') {
        definirFotoPendente({ comprovante: null, erro: TEXTOS.fotoPerdida })
      } else {
        definirFotoPendente({ comprovante: null, erro: TEXTOS.falhaPrepararFoto })
      }
    })
    return () => {
      ativo = false
    }
  }, [podeRegistrarPagamento, quemPede])

  return (
    <Tela>
      <TopoComVoltar titulo={dados ? undefined : TEXTOS.cobrancaTitulo} testID="cobranca-voltar" />
      {dados ? (
        <Aberta
          dados={dados}
          detalhe={detalhe}
          historico={historico}
          fotoPendente={fotoPendente}
          aoUsarFoto={() => definirFotoPendente(null)}
        />
      ) : (
        <View style={estilos.conteudo}>
          {detalhe.isError ? (
            <FalhaDaLista
              mensagem={mensagemDoErroDaCobranca(detalhe.error)}
              aoTentar={() => void detalhe.refetch()}
            />
          ) : (
            <ListaCarregando />
          )}
        </View>
      )}
    </Tela>
  )
}

interface PropsDaAberta {
  dados: DetalheDaCobranca
  detalhe: ReturnType<typeof useDetalheDaCobranca>
  historico: ReturnType<typeof useHistoricoDaCobranca>
  fotoPendente: FotoPendenteInicial | null
  aoUsarFoto: () => void
}

function Aberta({ dados, detalhe, historico, fotoPendente, aoUsarFoto }: PropsDaAberta) {
  const [atualizada, definirAtualizada] = useState(false)
  const acoes = useAcoesDaCobranca({
    detalhe: dados,
    fotoPendente,
    aoAbrir: () => definirAtualizada(false),
    aoConcluir: () => {
      aoUsarFoto()
      definirAtualizada(true)
    },
  })
  return (
    <DetalheComAcoes
      testID="detalhe-da-cobranca"
      atualizando={detalhe.isRefetching}
      aoAtualizar={() => {
        void detalhe.refetch()
        void historico.refetch()
      }}
      falha={detalhe.isError ? mensagemDoErroDaCobranca(detalhe.error) : null}
      destaque={
        <DestaqueDoDetalhe
          testID="cabecalho-da-cobranca"
          selos={[
            {
              texto: textoDaSituacaoDaCobranca(dados.situacao),
              tom: tomDaSituacaoDaCobranca(dados.situacao),
              testID: 'situacao-da-cobranca',
              informacao:
                dados.situacao === 'EM_VALIDACAO' ? TEXTOS.explicacoes.campos.emValidacao : undefined,
            },
          ]}
          titulo={dados.descricao}
          valor={reais(dados.valor)}
          detalhes={[TEXTOS.devedor(dados.devedor.nome)]}
        />
      }
      aviso={atualizada ? TEXTOS.cobrancaAtualizada : null}
      {...acoes}
      testIDDaBarra="acoes-da-cobranca"
    >
      <Cartao>
        <Linha rotulo={TEXTOS.rotuloCategoria} valor={dados.categoria_nome} />
        <Linha rotulo={TEXTOS.rotuloVencimento} valor={dataDaApi(dados.vencimento)} />
        {dados.situacao === 'PAGA' && <Recibo cobrancaId={dados.id} />}
      </Cartao>
      {dados.acoes.includes('registrar_pagamento') && <CartaoPix detalhe={dados} />}
      <SecoesDaCobranca detalhe={dados} historico={historico} />
    </DetalheComAcoes>
  )
}

function Recibo({ cobrancaId }: { cobrancaId: string }) {
  const conectado = useConectado()
  const recibo = useAbrirArquivo((api) => baixarRecibo(api, cobrancaId), mensagemDoErroDaCobranca)
  return (
    <>
      <Botao
        rotulo={recibo.abrindo ? TEXTOS.abrindoArquivo : TEXTOS.baixarRecibo}
        variante="secundario"
        aoTocar={recibo.abrir}
        desabilitado={!conectado || recibo.abrindo}
        testID="baixar-recibo"
      />
      {recibo.erro && <Texto variante="erro">{recibo.erro}</Texto>}
    </>
  )
}

const estilos = StyleSheet.create({ conteudo: { paddingHorizontal: 16, paddingTop: 4 } })
