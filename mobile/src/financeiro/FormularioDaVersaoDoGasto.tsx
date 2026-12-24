import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useNovaVersaoDoGasto, type AcaoDaVersao } from '@/aprovacoes/comandos'
import type { VersaoEditavelDoGasto } from '@/aprovacoes/conteudo'
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { valorParaEdicao } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

import { CamposDoGasto, useEstadoDoGasto } from './CamposDoGasto'
import { useReferenciasDeGastos } from './consultasDeSaidas'
import { FalhaDaArea } from './FalhaDaArea'
import { itensParaApi } from './ItensDoGasto'

function ativo(lista: { id: string }[], id: string | null): string | null {
  return id && lista.some((item) => item.id === id) ? id : null
}

// Reenviar ou editar a solicitação de gasto com a versão atual preenchida (RF-163). A cotação e, num
// complemento, a categoria, o setor e a saída de origem vão como estão na versão (RF-079).
export function FormularioDaVersaoDoGasto({
  acao,
  solicitacaoId,
  versao,
  aoFechar,
  aoConcluir,
}: {
  acao: AcaoDaVersao
  solicitacaoId: string
  versao: VersaoEditavelDoGasto
  aoFechar: () => void
  aoConcluir: () => void
}) {
  const conectado = useConectado()
  const referencias = useReferenciasDeGastos(true)
  const comando = useNovaVersaoDoGasto(solicitacaoId)
  const doComplemento = versao.saidaOrigemId !== null
  const estado = useEstadoDoGasto({
    descricao: versao.descricao,
    categoriaId: versao.categoriaId,
    setorId: versao.setorId,
    itens: versao.itens.map((item) => ({ descricao: item.descricao, valor: valorParaEdicao(item.valor) })),
  })
  const [erro, definirErro] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  usePerguntarAntesDeDescartar(estado.preenchido && !comando.isPending)

  function conteudo(): Record<string, unknown> {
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
      cotacao_id: versao.cotacao?.id ?? null,
      ...(versao.saidaOrigemId ? { saida_origem_id: versao.saidaOrigemId } : {}),
    }
  }

  async function confirmar() {
    definirErro(null)
    try {
      await comando.mutateAsync({ acao, conteudo: conteudo(), justificativa: estado.justificativa })
      aoConcluir()
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <Secao titulo={TEXTOS.acoesDaVersaoDoGasto[acao] ?? acao}>
      {referencias.data ? (
        <CamposDoGasto
          uso={doComplemento ? 'versao_do_complemento' : 'versao'}
          estado={estado}
          referencias={referencias.data}
          erro={erro}
          prefixo="versao"
          cotacaoMantida={versao.cotacao?.nome ?? null}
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
          desabilitado={!conectado || comando.isPending || !referencias.data}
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
