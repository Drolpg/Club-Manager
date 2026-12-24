import { router } from 'expo-router'

import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { LinhaDeRegistro } from '@/ui'

import type { ItemDeSaida } from './consultasDeSaidas'
import { textoDaSituacaoDaSaida, tomDaSituacaoDaSaida } from './rotulos'

// Os valores e o atraso vêm prontos da API; o app não soma nem compara (RNF-16).
export function ItemDaSaida({
  item,
  primeira,
  ultima,
}: {
  item: ItemDeSaida
  primeira: boolean
  ultima: boolean
}) {
  const situacao = textoDaSituacaoDaSaida(item.situacao)
  const categoria = TEXTOS.categoriaESetor(item.categoria_nome, item.setor_nome)
  const aprovado = TEXTOS.aprovadoValor(reais(item.valor_aprovado_total))
  const enviado = TEXTOS.enviadoValor(reais(item.total_enviado))
  // O rótulo do botão reúne os dados do item para o leitor de tela (RNF-21).
  const rotulo = [
    item.descricao,
    TEXTOS.seloDeSituacao(situacao),
    ...(item.em_atraso ? [TEXTOS.emAtraso] : []),
    item.solicitante.nome,
    categoria,
    aprovado,
    enviado,
  ].join(', ')

  return (
    <LinhaDeRegistro
      id={item.id}
      testID={`saida-${item.id}`}
      primeira={primeira}
      ultima={ultima}
      rotulo={rotulo}
      aoTocar={() => router.push({ pathname: '/saida/[id]', params: { id: item.id } })}
      titulo={item.descricao}
      // São dois valores, cada um com o seu nome: nenhum deles sozinho é "o" valor da linha.
      detalhes={[[item.solicitante.nome], [categoria], [aprovado], [enviado]]}
      selos={[
        { texto: situacao, tom: tomDaSituacaoDaSaida(item.situacao) },
        ...(item.em_atraso
          ? [{ texto: TEXTOS.emAtraso, tom: 'erro' as const, rotulo: TEXTOS.emAtraso }]
          : []),
      ]}
    />
  )
}
