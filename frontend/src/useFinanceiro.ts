import { useCallback, useEffect, useState } from 'react'
import { aprovacoes, type Motivo } from './api/aprovacoes'
import { financeiro, type FinalidadeDaPessoa, type PessoaFinanceira } from './api/financeiro'
import { useSessao } from './sessao'
import { temPermissao, useMinhasDaMoldura } from './useMinhas'

export function usePodeFinanceiro(permissao: string): boolean {
  const { usuario } = useSessao()
  const { detalhe } = useMinhasDaMoldura()
  return !!usuario?.admin || temPermissao(detalhe, permissao)
}

export interface MotivosDoTipo {
  itens: Motivo[]
  falhou: boolean
  tentarDeNovo: () => void
}

/** Os motivos ativos do tipo de decisão, para o `SeletorDeMotivo`. Sem tipo, nada é pedido à API. */
export function useMotivosPorTipo(tipoDeDecisao: string | null): MotivosDoTipo {
  const [itens, definirItens] = useState<Motivo[]>([])
  const [falhou, definirFalhou] = useState(false)
  const [tentativa, definirTentativa] = useState(0)
  useEffect(() => {
    if (!tipoDeDecisao) return
    let vivo = true
    aprovacoes
      .motivos(tipoDeDecisao)
      .then((lista) => vivo && definirItens(lista))
      .catch(() => vivo && definirFalhou(true))
    return () => {
      vivo = false
    }
  }, [tipoDeDecisao, tentativa])

  const tentarDeNovo = useCallback(() => {
    definirFalhou(false)
    definirTentativa((atual) => atual + 1)
  }, [])
  return { itens, falhou, tentarDeNovo }
}

export interface PessoasParaEscolher {
  /** `null` até a lista chegar. */
  itens: PessoaFinanceira[] | null
  falhou: boolean
  tentarDeNovo: () => void
}

/**
 * As pessoas que a API oferece para a finalidade (só ID e nome). Sem finalidade, nada é pedido. Para
 * `filtro`, vêm os diretores das referências, que toda a gestão lê: nas outras finalidades, quem não pode
 * criar recebe a lista vazia.
 */
export function usePessoasParaEscolher(
  finalidade: FinalidadeDaPessoa | 'filtro' | null,
): PessoasParaEscolher {
  // A finalidade muda quando as permissões chegam: a resposta só vale para a que a pediu.
  const [lido, definirLido] = useState<{ de: string; itens: PessoaFinanceira[] | null } | null>(null)
  const [tentativa, definirTentativa] = useState(0)
  useEffect(() => {
    if (!finalidade) return
    let vivo = true
    const pedido =
      finalidade === 'filtro'
        ? financeiro.referenciasGastos().then((referencias) => referencias.diretores_ativos)
        : financeiro.pessoas(finalidade)
    pedido
      .then((itens) => vivo && definirLido({ de: finalidade, itens }))
      .catch(() => vivo && definirLido({ de: finalidade, itens: null }))
    return () => {
      vivo = false
    }
  }, [finalidade, tentativa])

  const tentarDeNovo = useCallback(() => {
    definirLido(null)
    definirTentativa((atual) => atual + 1)
  }, [])
  const valido = lido?.de === finalidade ? lido : null
  return { itens: valido?.itens ?? null, falhou: !!valido && !valido.itens, tentarDeNovo }
}
