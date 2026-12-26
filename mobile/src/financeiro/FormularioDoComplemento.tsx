import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { useMontado } from '@/arquivos/montado'
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

import { CamposDoGasto, useEstadoDoGasto } from './CamposDoGasto'
import { useComandoDaSaida } from './comandosDeSaidas'
import { aoRecusarAcessoFinanceiro } from './consultas'
import { useReferenciasDeGastos } from './consultasDeSaidas'
import { useCotacaoDoGasto } from './cotacaoDoGasto'
import { FalhaDaArea } from './FalhaDaArea'
import { Rodape, type PropsDoFormulario } from './FormulariosDeEnvioEPrestacao'
import { itensParaApi } from './ItensDoGasto'
import { textoDaAcaoDaSaida } from './rotulos'

// O complemento usa o formulário do gasto sem categoria e setor, que vêm da saída (RF-079). A cotação vai
// antes, à parte, e o aprovador indicado só quando a API o exige (RF-035, RNF-16).
export function FormularioDoComplemento({
  detalhe,
  comprovanteInicial,
  erroInicial,
  aoFechar,
  aoConcluir,
}: PropsDoFormulario) {
  const cliente = useQueryClient()
  const referencias = useReferenciasDeGastos(true)
  const estado = useEstadoDoGasto({}, comprovanteInicial, erroInicial)
  const garantirCotacao = useCotacaoDoGasto(estado.cotacao)
  const montado = useMontado()
  const comando = useComandoDaSaida(detalhe.id)
  const [enviando, definirEnviando] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  usePerguntarAntesDeDescartar(estado.preenchido && !enviando)

  async function confirmar() {
    definirErro(null)
    definirEnviando(true)
    try {
      const cotacaoId = await garantirCotacao()
      // Quem saiu da tela enquanto o arquivo subia desistiu do pedido.
      if (!montado.current) return
      await comando.mutateAsync({
        acao: 'pedir_complemento',
        itens: itensParaApi(estado.itens),
        descricao: estado.descricao,
        cotacaoId,
        aprovadorIndicadoId: estado.aprovadorId,
      })
      estado.cotacao.descartarEnviado()
      aoConcluir(TEXTOS.complementoSolicitado)
    } catch (falha) {
      aoRecusarAcessoFinanceiro(cliente, falha)
      definirErro(falha)
    } finally {
      definirEnviando(false)
    }
  }

  return (
    <Secao
      titulo={textoDaAcaoDaSaida('pedir_complemento')}
      informacao={TEXTOS.explicacoes.campos.complemento}
    >
      {referencias.data ? (
        <CamposDoGasto
          uso="complemento"
          estado={estado}
          referencias={referencias.data}
          erro={erro}
          prefixo="saida-complemento"
        />
      ) : referencias.isError ? (
        <FalhaDaArea erro={referencias.error} aoTentar={() => void referencias.refetch()} />
      ) : (
        <Texto variante="suave">{TEXTOS.carregando}</Texto>
      )}
      <Rodape
        acao="pedir_complemento"
        pronto={Boolean(referencias.data)}
        pendente={enviando}
        erro={erro}
        aoConfirmar={() => void travar(confirmar)}
        aoFechar={aoFechar}
      />
    </Secao>
  )
}
