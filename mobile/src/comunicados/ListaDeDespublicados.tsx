import { TEXTOS } from '@/textos'
import { itensDasPaginas, ListaEmCartao } from '@/ui'

import { useDespublicados } from './consultas'
import { ItemDoComunicado } from './ItemDoComunicado'

// Os comunicados despublicados que o usuário pode ver, com o motivo (RF-137, RN-014): quem gerencia vê todos,
// os demais só os próprios, e a API decide. O toque abre o detalhe, onde "Republicar" vem pelo `acoes`.
export function ListaDeDespublicados() {
  const lista = useDespublicados()
  return (
    <ListaEmCartao
      separados
      consulta={lista}
      itens={itensDasPaginas(lista.data)}
      chave={(item) => item.id}
      desenhar={(item) => <ItemDoComunicado item={item} despublicado />}
      vazio={TEXTOS.nenhumComunicadoDespublicado}
      orientacao={TEXTOS.orientacoes.despublicados}
      testID="despublicados-lista"
      testIDDeMais="despublicados-carregar-mais"
    />
  )
}
