import { router } from 'expo-router'

import { mudou } from '@/envio/descarte'
import { reais } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Cartao, Destaque, itensDasPaginas, ListaEmCartao, Texto } from '@/ui'

import { usePodeRegistrarEntrada } from './acoesGerais'
import {
  SEM_FILTROS_ENTRADAS,
  useEntradas,
  useResumoEntradas,
  useTrocarFiltrosEntradas,
  type FiltrosEntradas,
  type PropsDaArea,
} from './consultas'
import { mensagemDoErroDaCobranca } from './erros'
import { FiltrosDeEntradas } from './FiltrosDeEntradas'
import { ItemDaEntrada } from './ItemDaEntrada'

// O resumo vem pronto da API; o app não soma valores nem conta itens (RNF-16). Uma falha dele não trava a
// lista.
function ResumoDeEntradas({ resumo }: { resumo: ReturnType<typeof useResumoEntradas> }) {
  const erro = resumo.isError && <Texto variante="erro">{mensagemDoErro(resumo.error)}</Texto>
  if (resumo.data) {
    return (
      <>
        <Destaque
          testID="entradas-resumo"
          rotulo={TEXTOS.totalValidado(resumo.data.quantidade)}
          informacao={TEXTOS.explicacoes.campos.totalValidado}
          valor={reais(resumo.data.total)}
        />
        {erro}
      </>
    )
  }
  if (!erro) return null
  return (
    <Cartao testID="entradas-resumo">
      {erro}
    </Cartao>
  )
}

// Área "Entradas" da aba Financeiro (RF-071, RF-164).
export function AreaDeEntradas({ filtros, aoFiltrar }: PropsDaArea<FiltrosEntradas>) {
  const conectado = useConectado()
  const podeRegistrar = usePodeRegistrarEntrada()
  const lista = useEntradas(filtros)
  const resumo = useResumoEntradas(filtros)
  const trocarFiltros = useTrocarFiltrosEntradas(filtros, aoFiltrar)
  return (
    <ListaEmCartao
      consulta={lista}
      itens={itensDasPaginas(lista.data)}
      chave={(item) => item.id}
      desenhar={(item, posicao) => <ItemDaEntrada item={item} {...posicao} />}
      vazio={TEXTOS.nenhumaEntrada}
      orientacao={podeRegistrar ? TEXTOS.orientacoes.registrarEntrada : TEXTOS.orientacoes.entradas}
      filtrada={mudou(filtros, SEM_FILTROS_ENTRADAS)}
      busca={filtros.busca}
      textoDoErro={mensagemDoErroDaCobranca}
      aoAtualizar={() => void resumo.refetch()}
      testID="entradas-lista"
      testIDDeMais="entradas-carregar-mais"
    >
      <ResumoDeEntradas resumo={resumo} />
      {podeRegistrar && (
        <Botao
          rotulo={TEXTOS.novaEntrada}
          aoTocar={() => router.push('/entrada/nova')}
          desabilitado={!conectado}
          testID="entradas-nova"
        />
      )}
      <FiltrosDeEntradas filtros={filtros} aoMudar={trocarFiltros} />
    </ListaEmCartao>
  )
}
