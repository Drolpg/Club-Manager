import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

import { useMeuAcesso } from './consultas'

// As permissões só pelo nome que a API devolve; o código delas não é lido (RNF-16).
export function MeuAcesso() {
  const acesso = useMeuAcesso()
  const permissoes = acesso.data?.permissoes
  return (
    <Secao titulo={TEXTOS.perfil.meuAcesso}>
      {permissoes?.map(({ nome }) => (
        <Texto key={nome} testID="acesso-permissao">
          {nome}
        </Texto>
      ))}
      {permissoes?.length === 0 && <Texto>{TEXTOS.perfil.nenhumaPermissao}</Texto>}
      {!acesso.data && acesso.isError && (
        <FalhaDaArea erro={acesso.error} aoTentar={() => void acesso.refetch()} />
      )}
      {acesso.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
    </Secao>
  )
}
