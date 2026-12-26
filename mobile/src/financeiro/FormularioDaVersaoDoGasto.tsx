import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useNovaVersaoDoGasto, type AcaoDaVersao } from '@/aprovacoes/comandos'
import type { VersaoEditavelDoGasto } from '@/aprovacoes/conteudo'
import { useMontado } from '@/arquivos/montado'
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { valorParaEdicao } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

import { CamposDoGasto, useEstadoDoGasto } from './CamposDoGasto'
import { daAreaFinanceira } from './consultas'
import { useReferenciasDeGastos } from './consultasDeSaidas'
import { useCotacaoDoGasto } from './cotacaoDoGasto'
import { FalhaDaArea } from './FalhaDaArea'
import type { FotoRecuperada } from './fotoRecuperada'
import { itensParaApi } from './ItensDoGasto'

function ativo(lista: { id: string }[], id: string | null): string | null {
  return id && lista.some((item) => item.id === id) ? id : null
}

// Reenviar ou editar a solicitação de gasto com a versão atual preenchida (RF-163). Num complemento, a
// categoria, o setor e a saída de origem vão como estão na versão (RF-079). A cotação também, a não ser que,
// no reenvio, a pessoa escolha outra: ela vai antes, à parte, como no pedido de gasto.
export function FormularioDaVersaoDoGasto({
  acao,
  solicitacaoId,
  versao,
  foto = null,
  cancelaOEnvio,
  aoFechar,
  aoConcluir,
}: {
  acao: AcaoDaVersao
  solicitacaoId: string
  versao: VersaoEditavelDoGasto
  /** A foto da cotação que o Android devolveu depois de encerrar o app. */
  foto?: FotoRecuperada | null
  /** O gasto já foi aprovado: a edição o tira de quem envia o recurso. */
  cancelaOEnvio: boolean
  aoFechar: () => void
  aoConcluir: () => void
}) {
  const conectado = useConectado()
  const referencias = useReferenciasDeGastos(true)
  const comando = useNovaVersaoDoGasto(solicitacaoId)
  const doComplemento = versao.saidaOrigemId !== null
  const estado = useEstadoDoGasto(
    {
      descricao: versao.descricao,
      categoriaId: versao.categoriaId,
      setorId: versao.setorId,
      itens: versao.itens.map((item) => ({ descricao: item.descricao, valor: valorParaEdicao(item.valor) })),
    },
    foto?.comprovante ?? null,
    foto?.erro ?? null,
  )
  const garantirCotacao = useCotacaoDoGasto(estado.cotacao)
  const cliente = useQueryClient()
  const montado = useMontado()
  const [enviando, definirEnviando] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  usePerguntarAntesDeDescartar(estado.preenchido && !enviando)

  function conteudo(cotacaoNova: string | null): Record<string, unknown> {
    const dados = referencias.data
    // Categoria ou setor que não estão mais entre os ativos ficam fora: a API diz que o campo é obrigatório.
    const categoriaId = doComplemento
      ? versao.categoriaId
      : ativo(dados?.categorias_saida ?? [], estado.categoriaId)
    const setorId = doComplemento ? versao.setorId : ativo(dados?.setores ?? [], estado.setorId)
    return {
      descricao: estado.descricao,
      ...(categoriaId ? { categoria_id: categoriaId } : {}),
      ...(setorId ? { setor_id: setorId } : {}),
      itens: itensParaApi(estado.itens),
      cotacao_id: cotacaoNova ?? versao.cotacao?.id ?? null,
      ...(versao.saidaOrigemId ? { saida_origem_id: versao.saidaOrigemId } : {}),
    }
  }

  async function confirmar() {
    definirErro(null)
    definirEnviando(true)
    try {
      const cotacaoNova = await daAreaFinanceira(cliente, garantirCotacao())
      // Quem saiu da tela enquanto o arquivo subia desistiu do reenvio.
      if (!montado.current) return
      await comando.mutateAsync({
        acao,
        conteudo: conteudo(cotacaoNova),
        justificativa: estado.justificativa,
      })
      estado.cotacao.descartarEnviado()
      aoConcluir()
    } catch (falha) {
      definirErro(falha)
    } finally {
      definirEnviando(false)
    }
  }

  return (
    <Secao titulo={TEXTOS.acoesDaVersaoDoGasto[acao] ?? acao}>
      {cancelaOEnvio && <Texto variante="forte">{TEXTOS.editarCancelaOEnvio}</Texto>}
      {referencias.data ? (
        <CamposDoGasto
          uso={doComplemento ? 'versao_do_complemento' : 'versao'}
          estado={estado}
          referencias={referencias.data}
          erro={erro}
          prefixo="versao"
          cotacaoMantida={versao.cotacao?.nome ?? null}
          podeTrocarCotacao={acao === 'reenviar'}
          comJustificativa={acao === 'editar'}
        />
      ) : referencias.isError ? (
        <FalhaDaArea erro={referencias.error} aoTentar={() => void referencias.refetch()} />
      ) : (
        <Texto variante="suave">{TEXTOS.carregando}</Texto>
      )}
      {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
      <View style={estilos.botoes}>
        <Botao
          rotulo={TEXTOS.confirmar}
          aoTocar={() => void travar(confirmar)}
          desabilitado={!conectado || enviando || !referencias.data}
          testID={`versao-confirmar-${acao}`}
        />
        <Botao
          rotulo={TEXTOS.fechar}
          variante="secundario"
          aoTocar={aoFechar}
          testID={`versao-fechar-${acao}`}
        />
      </View>
    </Secao>
  )
}

const estilos = StyleSheet.create({ botoes: { gap: 8 } })
