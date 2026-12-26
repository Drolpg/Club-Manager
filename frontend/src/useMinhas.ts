import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { permissoes, type DetalheDoUsuario } from './api/permissoes'

/** Permissão de gerenciar convites, a mesma do catálogo da API. */
export const CONVITES_GERENCIAR = 'convites.gerenciar'
export const EVENTOS_PROPOR = 'eventos.propor'
export const COMUNICACAO_PUBLICAR = 'comunicacao.publicar'
export const COMUNICACAO_GERENCIAR = 'comunicacao.gerenciar'
export const COMUNICACAO_ENVIAR_DOCUMENTOS = 'comunicacao.enviar_documentos'
export const COMUNICACAO_REGISTRAR_ATAS = 'comunicacao.registrar_atas'
export const MARCA_GERENCIAR = 'marca.gerenciar'

export function temPermissao(detalhe: DetalheDoUsuario | null, codigo: string): boolean {
  return detalhe?.permissoes.some((p) => p.codigo === codigo) ?? false
}

interface Minhas {
  detalhe: DetalheDoUsuario | null
  erro: unknown
  carregando: boolean
  tentarDeNovo: () => void
}

/**
 * Cargo, setores e permissões de quem está logado, de `GET permissoes/minhas/`. Com `ativo` falso não consulta, e
 * `detalhe` fica vazio (quem perdeu o cargo não guarda o que tinha). Uma `versao` nova refaz a consulta, para as
 * telas mostrarem os dados atuais sem recarregar. `carregando` é verdadeiro até a primeira resposta (ou falha).
 */
export function useMinhas(ativo: boolean, versao = 0): Minhas {
  const [detalhe, definirDetalhe] = useState<DetalheDoUsuario | null>(null)
  const [erro, definirErro] = useState<unknown>(null)
  const [concluido, definirConcluido] = useState(false)
  const [tentativa, definirTentativa] = useState(0)

  useEffect(() => {
    if (!ativo) return
    let vivo = true
    permissoes
      .minhas()
      .then((resposta) => {
        if (!vivo) return
        definirDetalhe(resposta)
        definirErro(null)
      })
      .catch((falha) => vivo && definirErro(falha))
      .finally(() => vivo && definirConcluido(true))
    return () => {
      vivo = false
    }
  }, [ativo, versao, tentativa])

  const tentarDeNovo = useCallback(() => {
    definirErro(null)
    definirConcluido(false)
    definirTentativa((atual) => atual + 1)
  }, [])

  return {
    detalhe: ativo ? detalhe : null,
    erro: ativo ? erro : null,
    carregando: ativo && !concluido,
    tentarDeNovo,
  }
}

/** A moldura consulta as permissões uma vez, para o menu, e as telas dentro dela reaproveitam a resposta. */
export const ProvedorDeMinhas = createContext<Minhas | null>(null)

export function useMinhasDaMoldura(): Minhas {
  const minhas = useContext(ProvedorDeMinhas)
  if (!minhas) throw new Error('useMinhasDaMoldura precisa estar dentro da Moldura')
  return minhas
}
