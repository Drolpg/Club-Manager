import { useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { useMontado } from '@/arquivos/montado'
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useNavegarNoFoco } from '@/envio/useNavegarNoFoco'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { CamposDoGasto, useEstadoDoGasto } from '@/financeiro/CamposDoGasto'
import { usePedirGasto } from '@/financeiro/comandosDoGasto'
import { aoRecusarAcessoFinanceiro } from '@/financeiro/consultas'
import { useReferenciasDeGastos } from '@/financeiro/consultasDeSaidas'
import { useCotacaoDoGasto } from '@/financeiro/cotacaoDoGasto'
import { useFotoRecuperada } from '@/financeiro/fotoRecuperada'
import { itensParaApi } from '@/financeiro/ItensDoGasto'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, FalhaDaLista, ListaCarregando, Tela, Texto } from '@/ui'

// Pedir gasto (RF-073, RF-165): a tela aparece pelo botão que a API libera; o total é o da
// solicitação criada, que substitui esta tela (RNF-16).
export default function PedirGastoTela() {
  const conectado = useConectado()
  const cliente = useQueryClient()
  const referencias = useReferenciasDeGastos(true)
  const estado = useEstadoDoGasto()
  const garantirCotacao = useCotacaoDoGasto(estado.cotacao)
  const montado = useMontado()
  const pedir = usePedirGasto()
  const foto = useFotoRecuperada(true)
  const [enviando, definirEnviando] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const navegarNoFoco = useNavegarNoFoco()
  const { aplicar } = estado.cotacao
  usePerguntarAntesDeDescartar(estado.preenchido && !enviando && !pedir.isSuccess)

  useEffect(() => {
    if (foto?.comprovante) aplicar({ tipo: 'ok', comprovante: foto.comprovante })
    // A foto chega uma vez por tela.
  }, [foto])

  async function enviar() {
    definirErro(null)
    definirEnviando(true)
    try {
      const cotacaoId = await garantirCotacao()
      // Quem saiu da tela enquanto o arquivo subia desistiu do pedido.
      if (!montado.current) return
      const criada = await pedir.mutateAsync({
        descricao: estado.descricao,
        categoriaId: estado.categoriaId,
        setorId: estado.setorId,
        itens: itensParaApi(estado.itens),
        cotacaoId,
        aprovadorIndicadoId: estado.aprovadorId,
      })
      estado.cotacao.descartarEnviado()
      navegarNoFoco(() => router.replace({ pathname: '/solicitacao/[id]', params: { id: criada.id } }))
    } catch (falha) {
      aoRecusarAcessoFinanceiro(cliente, falha)
      definirErro(falha)
    } finally {
      definirEnviando(false)
    }
  }

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.pedirGasto} testID="gasto-voltar" />
      {!referencias.data ? (
        <View style={estilos.conteudo}>
          {referencias.isError ? (
            <FalhaDaLista
              mensagem={mensagemDoErro(referencias.error)}
              aoTentar={() => void referencias.refetch()}
            />
          ) : (
            <ListaCarregando />
          )}
        </View>
      ) : (
        <ScrollView
          testID="pedir-gasto"
          contentContainerStyle={estilos.conteudo}
          keyboardShouldPersistTaps="handled"
        >
          <CamposDoGasto
            uso="gasto"
            estado={estado}
            referencias={referencias.data}
            erro={erro}
            prefixo="gasto"
            emCartoes
          />
          {foto?.erro && <Texto variante="erro">{foto.erro}</Texto>}
          {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
          <Botao
            rotulo={TEXTOS.enviarSolicitacao}
            aoTocar={() => void travar(enviar)}
            desabilitado={!conectado || enviando}
            testID="gasto-enviar"
          />
        </ScrollView>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
