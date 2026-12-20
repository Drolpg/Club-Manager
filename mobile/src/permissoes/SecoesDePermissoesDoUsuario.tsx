import { useEffect } from 'react'

import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

import { useAoRecusarDePermissoes } from './acoesGerais'
import { useDetalheDePermissoes } from './detalheDoUsuario'
import { SecaoClassificacao } from './SecaoClassificacao'

/** As seções de permissões da tela do usuário, sobre uma única consulta do detalhe. */
export function SecoesDePermissoesDoUsuario({
  usuarioId,
  usuarioNome,
}: {
  usuarioId: string
  usuarioNome: string
}) {
  const detalhe = useDetalheDePermissoes(usuarioId)
  const aoRecusar = useAoRecusarDePermissoes()
  useEffect(() => aoRecusar(detalhe.error), [aoRecusar, detalhe.error])

  if (detalhe.data) {
    return (
      <SecaoClassificacao usuarioId={usuarioId} usuarioNome={usuarioNome} detalhe={detalhe.data} />
    )
  }
  return (
    <Secao titulo={TEXTOS.permissoes.classificacao}>
      {detalhe.isError ? (
        <FalhaDaArea erro={detalhe.error} aoTentar={() => void detalhe.refetch()} />
      ) : (
        <Texto variante="suave">{TEXTOS.carregando}</Texto>
      )}
    </Secao>
  )
}
