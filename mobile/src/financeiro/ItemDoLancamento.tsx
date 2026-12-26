import { router } from 'expo-router'

import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { LinhaDeRegistro } from '@/ui'

import type { ItemDeLancamento } from './consultasDeSaidas'
import { destinoDoLancamento } from './destinoDoRegistro'
import { textoDoEstadoDoLancamento, textoDoTipoDoLancamento, tomDoEstadoDoLancamento } from './rotulos'

// O valor vem com o sinal da API ("-R$ 100,00" no estorno); o app não soma nem troca o sinal (RNF-16).
export function ItemDoLancamento({
  item,
  primeira,
  ultima,
}: {
  item: ItemDeLancamento
  primeira: boolean
  ultima: boolean
}) {
  const destino = destinoDoLancamento(item)
  const tipo = textoDoTipoDoLancamento(item.tipo, item.subtipo)
  const estado = textoDoEstadoDoLancamento(item.estado)
  const valor = reais(item.valor)
  const realizado = item.valor_realizado ? TEXTOS.realizadoValor(reais(item.valor_realizado)) : null
  const realizadoEm = item.realizado_em ? TEXTOS.realizadoEm(dataDaApi(item.realizado_em)) : null
  // O rótulo do botão reúne os dados do item para o leitor de tela (RNF-21).
  const rotulo = [
    dataDaApi(item.data_referencia),
    tipo,
    item.descricao,
    item.categoria.nome,
    item.contraparte,
    valor,
    ...(realizado ? [realizado] : []),
    TEXTOS.seloDeSituacao(estado),
    ...(realizadoEm ? [realizadoEm] : []),
  ].join(', ')

  return (
    <LinhaDeRegistro
      id={item.id}
      testID={`lancamento-${item.tipo}-${item.id}`}
      primeira={primeira}
      ultima={ultima}
      rotulo={rotulo}
      aoTocar={destino ? () => router.push(destino) : undefined}
      titulo={item.descricao}
      detalhes={[
        [tipo, ' · ', dataDaApi(item.data_referencia)],
        [item.categoria.nome, ' · ', item.contraparte],
        ...(realizado ? [[realizado]] : []),
        ...(realizadoEm ? [[realizadoEm]] : []),
      ]}
      valor={valor}
      selos={[{ texto: estado, tom: tomDoEstadoDoLancamento(item.estado) }]}
    />
  )
}
