import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { PaginasSeguintes } from '@/perfil/PaginasSeguintes'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

import type { usePedidos } from './consultas'
import { ItemDoPedido } from './ItemDoPedido'

export function MeusRelatorios({ lista }: { lista: ReturnType<typeof usePedidos> }) {
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens)
  const conectado = useConectado()
  if (itens && itens.length > 0) {
    return (
      <Secao titulo={TEXTOS.relatorios.meusRelatorios} tipo="linhas">
        {itens.map((pedido) => (
          <ItemDoPedido key={pedido.id} pedido={pedido} />
        ))}
        {lista.hasNextPage && (
          <PaginasSeguintes
            rotulo={TEXTOS.carregarMais}
            temMais
            erro={lista.isFetchNextPageError ? lista.error : null}
            carregando={lista.isFetchingNextPage}
            aoCarregar={() => void lista.fetchNextPage()}
          />
        )}
      </Secao>
    )
  }
  return (
    <Secao titulo={TEXTOS.relatorios.meusRelatorios}>
      {lista.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
      {!itens && lista.isError && <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />}
      {!itens && !conectado && !lista.isError && <Texto>{TEXTOS.relatorios.semRede}</Texto>}
      {itens && <Texto>{TEXTOS.relatorios.nenhum}</Texto>}
    </Secao>
  )
}
