import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { View } from 'react-native'

import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useMontado } from '@/arquivos/montado'
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { CamposDoGasto, useEstadoDoGasto } from '@/financeiro/CamposDoGasto'
import { useReferenciasDeGastos } from '@/financeiro/consultasDeSaidas'
import { useCotacaoDoGasto } from '@/financeiro/cotacaoDoGasto'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { itensParaApi } from '@/financeiro/ItensDoGasto'
import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

import { RodapeDaAcao } from './AcoesDoEvento'
import { useAbrirOrcamento } from './comandos'
import { aoRecusarAcessoEventos, type DetalheDoEvento } from './consultas'
import { categoriaSugerida, descricaoSugerida } from './orcamento'

type Referencias = NonNullable<ReturnType<typeof useReferenciasDeGastos>['data']>

function Campos({
  evento,
  referencias,
  fotoRecuperada,
  aoFechar,
  aoConcluir,
}: {
  evento: DetalheDoEvento
  referencias: Referencias
  fotoRecuperada: ComprovanteEscolhido | null
  aoFechar: () => void
  aoConcluir: (texto: string) => void
}) {
  const cliente = useQueryClient()
  const estado = useEstadoDoGasto({
    descricao: descricaoSugerida(evento.titulo),
    categoriaId: categoriaSugerida(referencias.categorias_saida),
  })
  const garantirCotacao = useCotacaoDoGasto(estado.cotacao)
  const montado = useMontado()
  const abrir = useAbrirOrcamento(evento.id)
  const [enviando, definirEnviando] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const { aplicar } = estado.cotacao
  usePerguntarAntesDeDescartar(estado.preenchido && !enviando)

  useEffect(() => {
    if (fotoRecuperada) aplicar({ tipo: 'ok', comprovante: fotoRecuperada })
    // A foto chega uma vez por tela.
  }, [fotoRecuperada])

  async function confirmar() {
    definirErro(null)
    definirEnviando(true)
    try {
      const cotacaoId = await garantirCotacao()
      // Quem saiu da tela enquanto o arquivo subia desistiu do pedido.
      if (!montado.current) return
      await abrir.mutateAsync({
        descricao: estado.descricao,
        categoriaId: estado.categoriaId,
        setorId: estado.setorId,
        itens: itensParaApi(estado.itens),
        cotacaoId,
        aprovadorIndicadoId: referencias.precisa_indicar_aprovador ? estado.aprovadorId : null,
      })
      estado.cotacao.descartarEnviado()
      aoConcluir(TEXTOS.orcamentoAberto)
    } catch (falha) {
      aoRecusarAcessoEventos(cliente, falha)
      definirErro(falha)
    } finally {
      definirEnviando(false)
    }
  }

  return (
    <>
      <CamposDoGasto
        uso="orcamento"
        estado={estado}
        referencias={referencias}
        erro={erro}
        prefixo="evento-orcamento"
      />
      <RodapeDaAcao
        acao="vincular_orcamento"
        pendente={enviando}
        erro={erro}
        aoConfirmar={() => void travar(confirmar)}
        aoFechar={aoFechar}
      />
    </>
  )
}

// O orçamento do evento é o formulário do gasto num uso a mais (RF-086): descrição e categoria sugeridas como
// no site, setor, itens, cotação opcional por foto, galeria ou arquivo e, quando as referências do gasto o
// exigem, o aprovador indicado (RF-035, RF-170). O app não soma os itens: o total é o da API.
export function FormularioDoOrcamento({
  evento,
  fotoRecuperada,
  aoFechar,
  aoConcluir,
}: {
  evento: DetalheDoEvento
  fotoRecuperada: ComprovanteEscolhido | null
  aoFechar: () => void
  aoConcluir: (texto: string) => void
}) {
  const referencias = useReferenciasDeGastos(true)
  return (
    <View testID="evento-orcamento-formulario">
      <Secao titulo={TEXTOS.abrirOrcamento}>
        {referencias.data ? (
          <Campos
            evento={evento}
            referencias={referencias.data}
            fotoRecuperada={fotoRecuperada}
            aoFechar={aoFechar}
            aoConcluir={aoConcluir}
          />
        ) : referencias.isError ? (
          <FalhaDaArea erro={referencias.error} aoTentar={() => void referencias.refetch()} />
        ) : (
          <Texto variante="suave">{TEXTOS.carregando}</Texto>
        )}
      </Secao>
    </View>
  )
}
