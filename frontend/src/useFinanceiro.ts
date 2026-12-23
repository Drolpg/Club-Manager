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

/** As pessoas que a API oferece para a finalidade (só ID e nome). Sem finalidade, nada é pedido. */
export function usePessoasParaEscolher(finalidade: FinalidadeDaPessoa | null): PessoasParaEscolher {
  const [itens, definirItens] = useState<PessoaFinanceira[] | null>(null)
  const [falhou, definirFalhou] = useState(false)
  const [tentativa, definirTentativa] = useState(0)
  useEffect(() => {
    if (!finalidade) return
    let vivo = true
    financeiro
      .pessoas(finalidade)
      .then((lista) => {
        if (!vivo) return
        definirItens(lista)
        definirFalhou(false)
      })
      .catch(() => vivo && definirFalhou(true))
    return () => {
      vivo = false
    }
  }, [finalidade, tentativa])

  const tentarDeNovo = useCallback(() => {
    definirFalhou(false)
    definirTentativa((atual) => atual + 1)
  }, [])
  return { itens, falhou, tentarDeNovo }
}
