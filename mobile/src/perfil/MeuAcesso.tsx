import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

import { useMeuAcesso } from './consultas'

// As permissões só pelo nome que a API devolve; o código delas não é lido (RNF-16).
export function MeuAcesso() {
  const acesso = useMeuAcesso()
  const conectado = useConectado()
  const permissoes = acesso.data?.permissoes
  // Sem rede, sem dado e sem erro a mostrar, não sobra o título sozinho (RF-171).
  if (!acesso.data && !acesso.isError && !conectado) return null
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
